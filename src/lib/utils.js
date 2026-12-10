import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const SPRING_TRANSITION = {
  type: "spring",
  stiffness: 380,
  damping: 32,
};

export const GENTLE_SPRING = {
  type: "spring",
  stiffness: 300,
  damping: 28,
};

export function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("Rp\u00A0", "Rp ");
}
