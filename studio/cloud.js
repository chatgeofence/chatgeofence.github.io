import { createClient } from '@supabase/supabase-js'

// Public project endpoint and publishable client key. Grants and RLS live in migrations.
export const endpoint = 'https://mgnvxjdrnpyyideuekhm.supabase.co'
export const publicKey = 'sb_publishable_LUDCATFqoWPKFrxDb_E3mg_y_sV8QHS'
export const db = createClient(endpoint, publicKey, {
  auth: { detectSessionInUrl: false, flowType: 'pkce' },
})
export const accountName = (user) => user?.email?.split('@')[0] || ''
export async function result(request) {
  const { data, error } = await request
  if (error) throw new Error(error.message)
  return data
}
export const usernameAddress = (name) =>
  name.trim().toLowerCase() + '@studio.invalid'
