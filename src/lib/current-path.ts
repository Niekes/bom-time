/** Whether the page at `pathname` is `href` or, unless exact, a page below it. */
export const isCurrentPath = (pathname: string | null, href: string, exact: boolean) =>
  pathname === href || (!exact && pathname?.startsWith(`${href}/`) === true);
