import qrcode from 'qrcode-generator'

/**
 * Qleex branded QR — the locked design (approved 2026-06): continuous violet→gold gradient,
 * soft-rounded finder eyes, a pixel-circle clear in the centre revealing the gradient «Q» mark,
 * error-correction level H (the cleared centre stays well within the ~30% recovery budget).
 *
 * Pure string builder → an <svg>. Render inline, or rasterise via [svgToPngBlob] for downloads
 * and the story-image generator. The encoded `data` lives only in the QR matrix, never in markup.
 */

// Brand «Q» mark (favicon path) as a self-contained gradient SVG, embedded as the centre logo.
// utf8 data-URI (not base64) keeps this SSR-safe — no btoa/Buffer needed.
const QPATH =
  'M374.7152034261242 421.0Q358.46252676659526 421.0 348.74625267665954 419.7633832976445Q339.0299785867238 418.5267665952891 331.4336188436831 414.4635974304068Q323.8372591006424 410.4004282655246 313.9443254817987 401.92077087794434Q299.1049250535332 388.4946466809422 288.3286937901499 376.65845824411133Q277.5524625267666 364.8222698072805 266.9528907922912 357.2259100642398Q256.35331905781584 349.62955032119913 241.51391862955032 349.62955032119913Q209.00856531049251 349.62955032119913 186.21948608137046 338.14668094218416Q163.4304068522484 326.66381156316913 149.29764453961457 307.7612419700214Q135.16488222698072 288.85867237687364 128.62847965738757 265.8929336188437Q122.09207708779444 242.9271948608137 122.09207708779444 220.31477516059957Q122.09207708779444 198.05567451820127 129.68843683083512 175.26659528907922Q137.2847965738758 152.47751605995717 152.6541755888651 133.3982869379015Q168.0235546038544 114.31905781584581 191.34261241970023 102.6595289079229Q214.66167023554604 91.0 246.10706638115633 91.0Q278.25910064239827 91.0 301.5781584582441 102.6595289079229Q324.89721627408994 114.31905781584581 339.7366167023555 133.57494646680942Q354.576017130621 152.830835117773 361.6423982869379 175.44325481798714Q368.7087794432548 198.05567451820127 368.7087794432548 220.31477516059957Q368.7087794432548 237.98072805139185 363.76231263383295 256.1766595289079Q358.81584582441116 274.372591006424 348.9229122055675 291.15524625267665Q339.0299785867238 307.93790149892936 324.01391862955035 321.1873661670236Q308.9978586723769 334.43683083511775 289.2119914346895 342.20985010706636Q299.458244111349 342.20985010706636 307.40792291220555 343.6231263383297Q315.3576017130621 345.0364025695931 323.1306209850107 349.0995717344754Q330.9036402569593 353.1627408993576 340.08993576017133 361.99571734475376Q352.4561027837259 373.3019271948608 359.69914346895075 380.3683083511777Q366.9421841541756 387.4346895074946 371.5353319057816 391.14453961456104Q376.1284796573876 394.8543897216274 380.1916488222698 396.0910064239829Q384.254817987152 397.3276231263383 389.90792291220555 397.3276231263383V421.0ZM248.58029978586725 323.83725910064237Q266.9528907922912 323.83725910064237 279.31905781584584 314.8276231263383Q291.68522483940046 305.8179871520343 299.1049250535332 291.3319057815846Q306.52462526766595 276.8458244111349 309.88115631691653 259.70985010706636Q313.23768736616705 242.57387580299786 313.23768736616705 226.32119914346896Q313.23768736616705 201.94218415417558 308.9978586723769 181.80299785867237Q304.7580299785867 161.66381156316916 295.9250535331906 147.00107066381156Q287.09207708779445 132.33832976445396 273.4892933618844 124.38865096359743Q259.88650963597433 116.4389721627409 241.51391862955032 116.79229122055673Q223.14132762312636 117.14561027837257 210.77516059957173 126.5085653104925Q198.40899357601714 135.87152034261243 191.1659528907923 150.53426124197003Q183.92291220556746 165.19700214132763 180.74304068522486 182.50963597430408Q177.56316916488225 199.82226980728052 177.56316916488225 216.07494646680942Q177.56316916488225 232.68094218415416 181.2730192719486 251.406852248394Q184.982869379015 270.1327623126338 193.10920770877945 286.7387580299786Q201.2355460385439 303.34475374732335 214.838329764454 313.5910064239829Q228.44111349036405 323.83725910064237 248.58029978586725 323.83725910064237Z'

// Gradient biased toward the dark end (violet → deep gold) so module contrast stays scannable.
const STOPS = [
  { o: 0, c: '#7C3AED' },
  { o: 0.55, c: '#8B3FE0' },
  { o: 1, c: '#B8902A' },
]

export interface StyledQrOptions {
  /** SVG side length in px (square). Default 520. */
  size?: number
  /** Quiet-zone width in modules. 4 = print-safe; 2 = tight (fills the card on screen). Default 4. */
  quiet?: number
  /** Unique gradient id suffix when multiple QRs share a document. Default 'qr'. */
  idSuffix?: string
}

/** Build the branded QR as a self-contained `<svg>` string. `data` is the URL to encode. */
export function buildStyledQrSvg(data: string, opts: StyledQrOptions = {}): string {
  const px = opts.size ?? 520
  const quiet = opts.quiet ?? 4
  const idn = opts.idSuffix ?? 'qr'

  const qr = qrcode(0, 'H')
  qr.addData(data)
  qr.make()
  const n = qr.getModuleCount()

  const total = n + quiet * 2
  const cell = px / total
  const off = quiet * cell
  const c0 = px / 2
  const rCells = Math.max(4.2, Math.round(n * 0.16))
  const cx = (n - 1) / 2
  const cy = (n - 1) / 2
  const inFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
  const fill = `url(#g${idn})`

  let rects = ''
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c) || inFinder(r, c)) continue
      const dr = r - cy
      const dc = c - cx
      if (Math.sqrt(dr * dr + dc * dc) <= rCells) continue // pixel-circle centre clear
      const x = (off + c * cell).toFixed(2)
      const y = (off + r * cell).toFixed(2)
      // +0.4 overlap removes hairline seams between modules when rasterised.
      rects += `<rect x="${x}" y="${y}" width="${(cell + 0.4).toFixed(2)}" height="${(cell + 0.4).toFixed(2)}" fill="${fill}"/>`
    }
  }

  const eye = (or: number, oc: number) => {
    const x = off + oc * cell
    const y = off + or * cell
    const s = 7 * cell
    const s5 = 5 * cell
    const s3 = 3 * cell
    return (
      `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${(cell * 2.3).toFixed(2)}" fill="${fill}"/>` +
      `<rect x="${x + cell}" y="${y + cell}" width="${s5}" height="${s5}" rx="${(cell * 1.7).toFixed(2)}" fill="#fff"/>` +
      `<rect x="${x + 2 * cell}" y="${y + 2 * cell}" width="${s3}" height="${s3}" rx="${(cell * 1.4).toFixed(2)}" fill="${fill}"/>`
    )
  }
  const eyes = eye(0, 0) + eye(0, n - 7) + eye(n - 7, 0)

  // Centre «Q» — inlined path (not a nested <image>) so the SVG rasterises cleanly to PNG with no
  // external/data-image load. objectBoundingBox gradient → consistent regardless of the scale.
  const rPx = rCells * cell
  const logoW = rPx * 2 * 0.8
  const scale = logoW / 512
  const logo =
    `<g transform="translate(${(c0 - logoW / 2).toFixed(2)} ${(c0 - logoW / 2).toFixed(2)}) scale(${scale.toFixed(4)})">` +
    `<g transform="translate(256 256) scale(1.5) translate(-256 -256)"><path d="${QPATH}" fill="url(#q${idn})"/></g></g>`

  const grad = `<linearGradient id="g${idn}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${px}" y2="${px}">${STOPS.map((s) => `<stop offset="${s.o}" stop-color="${s.c}"/>`).join('')}</linearGradient>`
  const qGrad = `<linearGradient id="q${idn}" x1="0.2" y1="0.18" x2="0.78" y2="0.82"><stop stop-color="#7C3AED"/><stop offset="1" stop-color="#B8902A"/></linearGradient>`

  // Explicit px width/height (not 100%) so the SVG has an intrinsic size when loaded into an
  // <img> for PNG rasterisation. Inline (StyledQr) overrides w/h to 100% via CSS to scale down.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">` +
    `<defs>${grad}${qGrad}</defs><rect width="${px}" height="${px}" fill="#fff"/>${rects}${eyes}${logo}</svg>`
  )
}

/** Rasterise a QR (or any) SVG string to a PNG Blob at `size`×`size` (browser only). */
export async function svgToPngBlob(svg: string, size: number): Promise<Blob> {
  const url = 'data:image/svg+xml,' + encodeURIComponent(svg)
  const img = new Image()
  img.crossOrigin = 'anonymous'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('QR render failed'))
    img.src = url
  })
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  ctx.drawImage(img, 0, 0, size, size)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
  if (!blob) throw new Error('toBlob failed')
  return blob
}
