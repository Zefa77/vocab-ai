export const LOGO_PATH =
  'M14 8H58C78 8 90 21 90 39C90 57 78 70 58 70H40V84L26 96H14ZM40 30H56C61.5 30 65 33.8 65 39C65 44.2 61.5 48 56 48H40Z'
export const LOGO_CARET = 'M54 78H86V92H54Z'

export function LogoMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B9FFE0" />
          <stop offset="1" stopColor="#2FD68F" />
        </linearGradient>
      </defs>
      <path fill="url(#logo-g)" fillRule="evenodd" d={LOGO_PATH} />
      <path fill="url(#logo-g)" d={LOGO_CARET} className="caret" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <a href="#top" className="flex items-center gap-2.5 text-white" aria-label="Prompter home">
      <LogoMark size={22} />
      <span className="text-[15px] font-bold tracking-[0.06em]">PROMPTER</span>
    </a>
  )
}
