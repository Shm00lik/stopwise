// What the open choice sheet (app/pick.tsx) is choosing: set just before it is pushed, read when it shows.
export type Option = { value: string; label: string; id?: string; disabled?: boolean }
export type PickRequest = { title: string; options: Option[]; value: string; onChange: (v: string) => void }

let request: PickRequest | null = null
export const setPickRequest = (r: PickRequest) => void (request = r)
export const getPickRequest = () => request
