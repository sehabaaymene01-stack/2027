import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ImagePlus } from 'lucide-react'
import { compressImage } from '../lib/images'
import { useUI, cx } from './ui'

export function BlobImage({ blob, className, alt = '' }: { blob?: Blob; className?: string; alt?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  if (!url) return null
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />
}

export function ImagePicker({ onPick, children, className }: { onPick: (b: Blob) => void; children?: ReactNode; className?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const { toast } = useUI()
  const [busy, setBusy] = useState(false)
  return (
    <>
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} className={cx('flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-card2 text-[14px] text-muted', className || 'h-24 w-full')}>
        {children || (
          <>
            <ImagePlus size={18} /> {busy ? 'Traitement…' : 'Ajouter une photo'}
          </>
        )}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setBusy(true)
          try {
            onPick(await compressImage(f))
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Image invalide', 'error')
          } finally {
            setBusy(false)
          }
        }}
      />
    </>
  )
}
