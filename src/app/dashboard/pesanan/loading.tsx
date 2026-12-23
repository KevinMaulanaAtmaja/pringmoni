import { LoadingProgress } from "@/components/ui/loading-progress"

export default function Loading() {
  return (
    <LoadingProgress
      title="Kelola Pesanan"
      label="Menyiapkan halaman pesanan"
      target={60}
    />
  )
}
