/** HP dan tablet: jari adalah alat utama. Laptop dengan layar sentuh tetap memakai tampilan laptop. */
export const SENTUH = matchMedia('(pointer: coarse)').matches

/** Diam-diam diabaikan di perangkat yang tidak bisa bergetar (iPhone, laptop). */
export function getar(pola: number | number[]) {
  if (SENTUH) navigator.vibrate?.(pola)
}
