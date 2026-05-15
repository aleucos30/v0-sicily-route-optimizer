import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("⚠️ Attenzione: Variabili d'ambiente Supabase mancanti in .env.local!")
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
