import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// A machine-level DEV path otherwise shadows Vite's boolean import.meta.env.DEV in Starlight Search.
delete process.env.DEV;

const site = 'https://clovers-agent.karisaya.top';

export default defineConfig({
  site,
  integrations: [
    starlight({
      title: 'Clovers Agent',
      titleDelimiter: '·',
      defaultLocale: 'root',
      locales: { root: { label: '简体中文', lang: 'zh-CN' } },
      favicon: '/assets/brand/favicon.svg',
      head: [
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/assets/brand/apple-touch-icon.png' } },
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}/assets/brand/og.png` } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#175d43' } },
      ],
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/clovers-project/clovers-agent' }],
      components: {
        Header: './src/components/Header.astro',
        Hero: './src/components/Home.astro',
      },
      customCss: ['./src/styles/theme.css'],
      expressiveCode: { styleOverrides: { borderRadius: '0.65rem' } },
      sidebar: [
        { label: '开始使用', items: ['docs', 'docs/quickstart'] },
        { label: '使用指南', items: ['docs/configuration', 'docs/sessions', 'docs/extensions', 'docs/faq'] },
      ],
      credits: false,
    }),
  ],
});
