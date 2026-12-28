import { LoadingProgress } from "@/components/ui/loading-progress"

export default function Loading() {
  return (
    <LoadingProgress
      label="Memuat menu"
      target={88}
      variant="bulat"
    />
  )
}
