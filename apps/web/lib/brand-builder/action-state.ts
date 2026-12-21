/** What every Brand Builder action returns (D219). Its own module so client components can import it without reaching the server code. */
export interface BrandActionState {
  readonly status: 'idle' | 'ok' | 'error'
  readonly message: string
}
