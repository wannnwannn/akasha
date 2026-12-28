import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { LibraryItem, LibraryStatus } from '../types/media';
import type { UserData } from '../types/user';

export interface SafeUpdateResult {
  ok: boolean;
  errorMessage?: string;
}

export function useLibrary(user: UserData | null) {
  const [userLibrary, setUserLibrary] = useState<LibraryItem[]>([]);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [lastInteractedId, setLastInteractedId] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  // Ref toujours à jour : évite de recréer les callbacks à chaque mutation
  const libraryRef = useRef<LibraryItem[]>(userLibrary);
  libraryRef.current = userLibrary;

  const fetchLibrary = useCallback(async () => {
    if (!user) {
      setUserLibrary([]);
      setIsLibraryLoading(false);
      return;
    }

    setIsLibraryLoading(true);
    const { data, error } = await supabase
      .from('user_media')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Erreur DB:', error.message);
      setDbError(error.message);
      setIsLibraryLoading(false);
      return;
    }

    setDbError(null);
    const items = (data || []) as LibraryItem[];
    setUserLibrary(items);
    setLastInteractedId((prev) => {
      if (prev && items.some((i) => i.id === prev)) return prev;
      return items.length > 0 ? items[0].id : null;
    });
    setIsLibraryLoading(false);
  }, [user]);

  useEffect(() => {
    void fetchLibrary();
  }, [fetchLibrary]);

  const safeUpdate = useCallback(
    async (
      id: string,
      updates: Partial<LibraryItem>,
      options?: { touchUpdatedAt?: boolean }
    ): Promise<SafeUpdateResult> => {
      const previous = libraryRef.current.find((item) => item.id === id);
      const payload: Partial<LibraryItem> = {
        ...updates,
        ...(options?.touchUpdatedAt === false
          ? {}
          : { updated_at: new Date().toISOString() }),
      };

      setUserLibrary((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...payload } : item
        )
      );

      const { error } = await supabase
        .from('user_media')
        .update(payload)
        .match({ id });

      if (error) {
        console.error('Erreur update user_media:', error.message);
        if (previous) {
          setUserLibrary((prev) =>
            prev.map((item) => (item.id === id ? previous : item))
          );
        }
        setDbError(error.message);
        return { ok: false, errorMessage: error.message };
      }

      setDbError(null);
      return { ok: true };
    },
    []
  );

  const addToLibrary = useCallback(
    async (
      payload: Omit<LibraryItem, 'id' | 'created_at' | 'updated_at'>
    ): Promise<SafeUpdateResult> => {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('user_media')
        .insert([
          {
            ...payload,
            created_at: now,
            updated_at: now,
          },
        ])
        .select('*')
        .single();

      if (error) {
        console.error('Erreur insert user_media:', error.message);
        setDbError(error.message);
        return { ok: false, errorMessage: error.message };
      }

      if (data) {
        const created = data as LibraryItem;
        setUserLibrary((prev) => [created, ...prev]);
        setLastInteractedId(created.id);
      }
      setDbError(null);
      return { ok: true };
    },
    []
  );

  const removeFromLibrary = useCallback(
    async (id: string): Promise<SafeUpdateResult> => {
      const previous = libraryRef.current.find((item) => item.id === id);
      setUserLibrary((prev) => prev.filter((item) => item.id !== id));

      const { error } = await supabase
        .from('user_media')
        .delete()
        .match({ id });

      if (error) {
        console.error('Erreur delete user_media:', error.message);
        if (previous) {
          setUserLibrary((prev) => [previous, ...prev]);
        }
        setDbError(error.message);
        return { ok: false, errorMessage: error.message };
      }

      setLastInteractedId((prev) => (prev === id ? null : prev));
      setDbError(null);
      return { ok: true };
    },
    []
  );

  const updateProgress = useCallback(
    async (item: LibraryItem, delta: number): Promise<SafeUpdateResult> => {
      const nextProgress = Math.max(0, item.progress + delta);
      if (
        delta > 0 &&
        item.total_episodes != null &&
        nextProgress > item.total_episodes
      ) {
        return { ok: true };
      }

      const updates: Partial<LibraryItem> = { progress: nextProgress };
      if (
        item.total_episodes != null &&
        nextProgress === item.total_episodes &&
        item.status !== 'completed'
      ) {
        updates.status = 'completed';
      }

      setLastInteractedId(item.id);
      return safeUpdate(item.id, updates);
    },
    [safeUpdate]
  );

  const handleToggleFavorite = useCallback(
    async (id: string, currentFav: boolean): Promise<SafeUpdateResult> => {
      return safeUpdate(id, { is_favorite: !currentFav });
    },
    [safeUpdate]
  );

  const changeStatus = useCallback(
    async (
      item: LibraryItem,
      status: LibraryStatus
    ): Promise<SafeUpdateResult> => {
      const updates: Partial<LibraryItem> = { status };
      if (status === 'completed' && item.total_episodes != null) {
        updates.progress = item.total_episodes;
      }
      return safeUpdate(item.id, updates);
    },
    [safeUpdate]
  );

  const handleDeleteAccount = useCallback(async (): Promise<SafeUpdateResult> => {
    if (!user) return { ok: false, errorMessage: 'Utilisateur non connecté' };

    const { error: mediaError } = await supabase
      .from('user_media')
      .delete()
      .match({ user_id: user.id });

    if (mediaError) {
      console.error('Erreur suppression user_media:', mediaError.message);
      return { ok: false, errorMessage: mediaError.message };
    }

    const { error: linksError } = await supabase
      .from('shared_links')
      .delete()
      .match({ user_id: user.id });

    if (linksError) {
      console.error('Erreur suppression shared_links:', linksError.message);
    }

    const { error: authError } = await supabase.rpc('delete_user');
    if (authError) {
      console.error('Erreur suppression compte:', authError.message);
      return { ok: false, errorMessage: authError.message };
    }

    await supabase.auth.signOut();
    setUserLibrary([]);
    return { ok: true };
  }, [user]);

  return {
    userLibrary,
    setUserLibrary,
    isLibraryLoading,
    lastInteractedId,
    setLastInteractedId,
    dbError,
    fetchLibrary,
    safeUpdate,
    addToLibrary,
    removeFromLibrary,
    updateProgress,
    handleToggleFavorite,
    changeStatus,
    handleDeleteAccount,
  };
}