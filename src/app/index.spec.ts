import html from '../index.html' with { loader: 'text' };

describe('index.html', () => {
  it('erlaubt das eigene Skript im Kopf: Hash in der Content-Security-Policy passt', async () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
    const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
    expect(html).toContain(`'sha256-${hash}'`);
  });
});
