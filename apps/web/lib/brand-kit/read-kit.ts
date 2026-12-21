import 'server-only'

import { createSupabaseServerClient } from '@/lib/supabase/server-client'

import { EMPTY_KIT, parseKit, type BrandKit } from './kit'

export interface KitRead {
  readonly kit: BrandKit
  /** False before the brand_kits table exists, or on a failed read. */
  readonly available: boolean
  /** The raw row, for the Brand Builder's sources, answers and draft. */
  readonly row: Record<string, unknown> | null
}

/** The workspace's kit, read under RLS. A missing table reads as an empty kit. */
export async function readBrandKit(): Promise<KitRead> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.from('brand_kits').select('*').limit(1).maybeSingle()
    if (error) return { kit: EMPTY_KIT, available: false, row: null }
    const row = (data as Record<string, unknown> | null) ?? null
    return { kit: parseKit(row), available: true, row }
  } catch {
    return { kit: EMPTY_KIT, available: false, row: null }
  }
}
