// CHANGELOG.md als Text im Bundle (import … with { loader: 'text' })
declare module '*.md' {
  const text: string;
  export default text;
}

// index.html als Text, nur für index.spec.ts
declare module '*.html' {
  const text: string;
  export default text;
}
