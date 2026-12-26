// CHANGELOG.md als Text im Bundle (import … with { loader: 'text' })
declare module '*.md' {
  const text: string;
  export default text;
}
