// Comprueba que un catálogo está bien escrito. Lo usan dos sitios: este repositorio, antes de publicar, y
// SeaStore, al leerlo. No importa nada, para que en los dos sea exactamente el mismo archivo.
//
// Un problema en una app la deja fuera sin afectar a las demás. Un aviso no la deja fuera, porque una SeaStore
// antigua tiene que poder leer catálogos con campos que aún no conoce. Antes de publicar no se admite ninguno.

export const VERSION_ESQUEMA = 1
export const CATEGORIAS = ['electricidad', 'estudios', 'juegos'] as const

export interface AppCatalogo {
  id: string
  nombre: string
  tipo: 'store' | 'web'
  estado: 'publicada' | 'proximamente'
  categoria: (typeof CATEGORIAS)[number]
  resumen: string
  paraQuien: string
  descripcion: string
  color: string
  icono: string
  portada: string
  capturas: string[]
  videoYoutube?: string
  funciones: { titulo: string; texto: string }[]
  novedades: { version: string; fecha: string; texto: string }[]
  necesitaInternet: boolean
  edadRecomendada: number | null
  calculosComprobados?: { version: string; fecha: string; referencias: string[] }
  /** Solo en las publicadas de tipo `store`. */
  store?: { idProducto: string; protocolo: string; version: string }
  /** Solo en las publicadas de tipo `web`. */
  url?: string
  version?: string
}

export interface Revision {
  /** Falso si no se puede usar nada: no es un catálogo o es de una versión que no se conoce. */
  legible: boolean
  apps: AppCatalogo[]
  /** Cada uno deja fuera una app o el catálogo entero. */
  problemas: string[]
  /** No dejan nada fuera, pero algo no está como debería. */
  avisos: string[]
}

type Objeto = Record<string, unknown>

const esObjeto = (dato: unknown): dato is Objeto => typeof dato === 'object' && dato !== null && !Array.isArray(dato)

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const VERSION = /^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/
// Solo los protocolos de mis apps: uno cualquiera podría abrir otras partes de Windows.
const PROTOCOLO = /^seastore-[a-z0-9]+(-[a-z0-9]+)*$/
const ID_PRODUCTO = /^[0-9A-Z]{12}$/
const ID_VIDEO = /^[\w-]{11}$/
const COLOR = /^#[0-9A-Fa-f]{6}$/
// Letras invisibles, saltos de línea y cambios de dirección del texto
const INVISIBLES = /[\p{C}\p{Zl}\p{Zp}]/u

const encaja = (patron: RegExp) => (dato: unknown) => typeof dato === 'string' && dato.length <= 200 && patron.test(dato)
const uno = (valores: readonly unknown[]) => (dato: unknown) => valores.includes(dato)
const texto = (maximo: number) => (dato: unknown) =>
  typeof dato === 'string' && dato !== '' && dato.length <= maximo && dato === dato.trim() && !INVISIBLES.test(dato)

/** Una fecha AAAA-MM-DD que existe: el 30 de febrero no vale. */
export function esFecha(dato: unknown): boolean {
  if (typeof dato !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dato)) return false
  const fecha = new Date(`${dato}T00:00:00Z`)
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(dato)
}

function esWebSegura(dato: unknown): boolean {
  if (typeof dato !== 'string' || dato.length > 500 || !dato.startsWith('https://') || !URL.canParse(dato)) return false
  const { protocol, username, password, href } = new URL(dato)
  // Si al leerla cambia, se escribió de una forma y abre otra cosa.
  return protocol === 'https:' && username === '' && password === '' && (href === dato || href === `${dato}/`)
}

type Campos = Record<string, { vale: (dato: unknown) => boolean; opcional?: boolean }>

/** Apunta en `problemas` lo que falta o está mal y, en `avisos`, lo que no se conoce. */
function revisarCampos(dato: Objeto, campos: Campos, donde: string, problemas: string[], avisos: string[]): void {
  for (const [campo, { vale, opcional }] of Object.entries(campos)) {
    if (!Object.hasOwn(dato, campo)) {
      if (!opcional) problemas.push(`${donde}: falta «${campo}»`)
    } else if (!vale(dato[campo])) problemas.push(`${donde}: «${campo}» no vale`)
  }
  for (const campo of Object.keys(dato)) if (!Object.hasOwn(campos, campo)) avisos.push(`${donde}: «${campo}» no es un campo conocido`)
}

/** Lo mismo con cada elemento de una lista. */
function revisarLista(dato: unknown, campos: Campos, donde: string, problemas: string[], avisos: string[]): void {
  if (!Array.isArray(dato)) return
  dato.forEach((elemento: unknown, i) => {
    const cual = `${donde} ${i + 1}`
    if (esObjeto(elemento)) revisarCampos(elemento, campos, cual, problemas, avisos)
    else problemas.push(`${cual}: no está bien escrito`)
  })
}

const lista = (maximo: number) => (dato: unknown) => Array.isArray(dato) && dato.length <= maximo
const CAMPOS_FUNCION: Campos = { titulo: { vale: texto(80) }, texto: { vale: texto(300) } }
const CAMPOS_NOVEDAD: Campos = { version: { vale: encaja(VERSION) }, fecha: { vale: esFecha }, texto: { vale: texto(500) } }
const CAMPOS_STORE: Campos = {
  idProducto: { vale: encaja(ID_PRODUCTO) },
  protocolo: { vale: encaja(PROTOCOLO) },
  version: { vale: encaja(VERSION) }
}
const CAMPOS_SELLO: Campos = {
  version: { vale: encaja(VERSION) },
  fecha: { vale: esFecha },
  referencias: { vale: (dato) => Array.isArray(dato) && dato.length > 0 && dato.length <= 20 && dato.every(texto(200)) }
}

function revisarApp(dato: Objeto, donde: string, problemas: string[], avisos: string[]): void {
  const { id, tipo, estado } = dato
  const publicada = estado === 'publicada'
  const carpeta = `apps/${String(id)}`
  revisarCampos(
    dato,
    {
      id: { vale: encaja(ID) },
      nombre: { vale: texto(100) },
      tipo: { vale: uno(['store', 'web']) },
      estado: { vale: uno(['publicada', 'proximamente']) },
      categoria: { vale: uno(CATEGORIAS) },
      resumen: { vale: texto(160) },
      paraQuien: { vale: texto(200) },
      descripcion: { vale: texto(1000) },
      color: { vale: encaja(COLOR) },
      // Las rutas salen del identificador: así una app no puede usar las imágenes de otra ni las de otro sitio.
      icono: { vale: uno([`${carpeta}/icono.png`]) },
      portada: { vale: uno([`${carpeta}/portada.png`]) },
      capturas: { vale: (rutas) => lista(12)(rutas) && (rutas as unknown[]).every((ruta, i) => ruta === `${carpeta}/captura-${i + 1}.png`) },
      videoYoutube: { vale: encaja(ID_VIDEO), opcional: true },
      funciones: { vale: lista(20) },
      novedades: { vale: lista(100) },
      necesitaInternet: { vale: (valor) => typeof valor === 'boolean' && (tipo !== 'web' || valor) },
      edadRecomendada: { vale: (edad) => edad === null || (Number.isInteger(edad) && (edad as number) >= 3 && (edad as number) <= 18) },
      calculosComprobados: { vale: esObjeto, opcional: true },
      store: { vale: esObjeto, opcional: !(publicada && tipo === 'store') },
      url: { vale: esWebSegura, opcional: !(publicada && tipo === 'web') },
      version: { vale: encaja(VERSION), opcional: !(publicada && tipo === 'web') }
    },
    donde,
    problemas,
    avisos
  )

  revisarLista(dato['funciones'], CAMPOS_FUNCION, `${donde}, función`, problemas, avisos)
  revisarLista(dato['novedades'], CAMPOS_NOVEDAD, `${donde}, novedad`, problemas, avisos)
  if (esObjeto(dato['store'])) revisarCampos(dato['store'], CAMPOS_STORE, `${donde}, store`, problemas, avisos)
  if (esObjeto(dato['calculosComprobados']))
    revisarCampos(dato['calculosComprobados'], CAMPOS_SELLO, `${donde}, sello`, problemas, avisos)

  if (estado === 'proximamente') {
    // Lo que aún no existe no se puede abrir, ni tiene versión, ni puede estar comprobado.
    for (const campo of ['store', 'url', 'version', 'calculosComprobados'])
      if (Object.hasOwn(dato, campo)) problemas.push(`${donde}: está en «proximamente» y no puede llevar «${campo}»`)
    if (Array.isArray(dato['novedades']) && dato['novedades'].length > 0)
      problemas.push(`${donde}: está en «proximamente» y no puede tener novedades`)
  }
  if (tipo === 'store')
    for (const campo of ['url', 'version'])
      if (Object.hasOwn(dato, campo)) problemas.push(`${donde}: es de tipo «store» y no puede llevar «${campo}»`)
  if (tipo === 'web' && Object.hasOwn(dato, 'store')) problemas.push(`${donde}: es de tipo «web» y no puede llevar «store»`)
}

/** Lo que no estropea la app, pero se vería raro: se corrige antes de publicar. */
function revisarNovedades(app: AppCatalogo, donde: string, avisos: string[]): void {
  if (app.estado !== 'publicada') return
  const actual = versionDe(app)
  if (app.novedades[0]?.version !== actual) avisos.push(`${donde}: la primera novedad tiene que ser la de la versión ${actual}`)
  const versiones = app.novedades.map(({ version }) => version)
  if (new Set(versiones).size !== versiones.length) avisos.push(`${donde}: hay dos novedades de la misma versión`)
  // Las fechas son AAAA-MM-DD: el orden del texto es el del calendario.
  if (app.novedades.some(({ fecha }, i) => i > 0 && fecha > app.novedades[i - 1]!.fecha))
    avisos.push(`${donde}: las novedades van de la más reciente a la más antigua`)
}

/** La versión publicada ahora mismo. Las próximas no tienen. */
export const versionDe = (app: AppCatalogo): string | undefined => app.store?.version ?? app.version

export function validarCatalogo(dato: unknown): Revision {
  const ilegible = (problema: string): Revision => ({ legible: false, apps: [], problemas: [problema], avisos: [] })
  if (!esObjeto(dato)) return ilegible('El catálogo no está bien escrito')
  if (dato['versionEsquema'] !== VERSION_ESQUEMA) return ilegible(`«versionEsquema» tiene que ser ${VERSION_ESQUEMA}`)
  if (!Array.isArray(dato['apps'])) return ilegible('El catálogo no tiene la lista de «apps»')

  const revision: Revision = { legible: true, apps: [], problemas: [], avisos: [] }
  for (const campo of Object.keys(dato))
    if (!['versionEsquema', 'apps'].includes(campo)) revision.avisos.push(`El catálogo tiene un campo que no se conoce: «${campo}»`)

  // Si algo se repite, vale la primera: la segunda ocuparía su sitio o abriría la app equivocada.
  const vistos = { identificador: new Set<string>(), 'producto de la Store': new Set<string>(), protocolo: new Set<string>() }
  dato['apps'].forEach((app: unknown, i) => {
    if (!esObjeto(app)) return void revision.problemas.push(`App ${i + 1}: no está bien escrita`)
    const donde = typeof app['id'] === 'string' && ID.test(app['id']) ? app['id'] : `App ${i + 1}`
    const problemas: string[] = []
    revisarApp(app, donde, problemas, revision.avisos)
    if (problemas.length === 0) {
      const buena = app as unknown as AppCatalogo
      const propios = { identificador: buena.id, 'producto de la Store': buena.store?.idProducto, protocolo: buena.store?.protocolo }
      const repetidos = Object.entries(propios).filter(([que, valor]) => valor !== undefined && vistos[que as keyof typeof vistos].has(valor))
      if (repetidos.length > 0) problemas.push(`${donde}: otra app tiene el mismo ${repetidos.map(([que]) => que).join(', ')}`)
      if (problemas.length === 0) {
        for (const [que, valor] of Object.entries(propios)) if (valor !== undefined) vistos[que as keyof typeof vistos].add(valor)
        revisarNovedades(buena, donde, revision.avisos)
        revision.apps.push(buena)
      }
    }
    revision.problemas.push(...problemas)
  })
  return revision
}
