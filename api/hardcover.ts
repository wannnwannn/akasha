import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const supabaseUrl =
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseKey =
  process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'server_misconfigured' });
  }

  const hardcoverToken = process.env.HARDCOVER_API_TOKEN;
  if (!hardcoverToken) {
    return res.status(500).json({ error: 'server_misconfigured' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      console.error('Tentative d’accès rejetée : Jeton invalide');
      return res.status(403).json({ error: 'forbidden' });
    }
  } catch (error) {
    console.error('Erreur vérification Supabase:', error);
    return res.status(500).json({ error: 'server_error' });
  }

  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'invalid_body' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch('https://api.hardcover.app/v1/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hardcoverToken}`,
      },
      body: JSON.stringify(req.body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error('Erreur API Hardcover:', response.status, text);
      return res.status(response.status).json({ error: 'hardcover_error' });
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch (error) {
    clearTimeout(timeoutId);
    console.error('Erreur critique sur l’appel Hardcover:', error);
    return res.status(502).json({ error: 'server_error' });
  }
}