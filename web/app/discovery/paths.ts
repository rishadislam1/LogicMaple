// One place decides what may be indexed, so headers, robots and the sitemap cannot disagree.
export const privatePaths = ['/admin', '/me', '/studio', '/auth', '/cart', '/checkout', '/saved', '/compare', '/assessments',
  '/certificates', '/media', '/unsubscribe', '/updates', '/services/request']
export const isPrivate = (path: string) => privatePaths.some(root => path === root || path.startsWith(root + '/'))
export const stripLocale = (path: string) => path.replace(/^\/(bn|en)(?=\/|$)/, '') || '/'
export const localize = (path: string, bangla: boolean) => bangla && !isPrivate(path) ? '/bn' + (path === '/' ? '' : path) : path
