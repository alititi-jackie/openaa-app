import {writeFile} from 'node:fs/promises';
const revision = 'cf8b88f5d239e1bea18afd741db2f33c71b789d1';
const response = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/sites.json');
if (!response.ok) throw new Error('Family roster unavailable: ' + response.status);
const sites = await response.json();
for (const site of sites) new URL(site.url);
await writeFile(new URL('../data/openaa-family.json', import.meta.url), JSON.stringify(sites,null,2) + '\n');

const aboutResponse = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/about.json');
if (!aboutResponse.ok) throw new Error('Shared brand copy unavailable: ' + aboutResponse.status);
await writeFile(new URL('../data/openaa-about.json', import.meta.url), JSON.stringify(await aboutResponse.json(), null, 2) + '\n');
