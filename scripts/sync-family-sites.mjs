import {writeFile} from 'node:fs/promises';
const revision = '46a13df88ac7d1eea596dbc8388f55a56f94e7b4';
const response = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/sites.json');
if (!response.ok) throw new Error('Family roster unavailable: ' + response.status);
const sites = await response.json();
for (const site of sites) new URL(site.url);
await writeFile(new URL('../data/openaa-family.json', import.meta.url), JSON.stringify(sites,null,2) + '\n');
