import {writeFile} from 'node:fs/promises';
const revision = '7b651b0ce743e799275fdd41c7b69e1ed9e2cfbc';
const response = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/sites.json');
if (!response.ok) throw new Error('Family roster unavailable: ' + response.status);
const sites = await response.json();
for (const site of sites) new URL(site.url);
await writeFile(new URL('../data/openaa-family.json', import.meta.url), JSON.stringify(sites,null,2) + '\n');

const aboutResponse = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/about.json');
if (!aboutResponse.ok) throw new Error('Shared brand copy unavailable: ' + aboutResponse.status);
await writeFile(new URL('../data/openaa-about.json', import.meta.url), JSON.stringify(await aboutResponse.json(), null, 2) + '\n');

const privacyResponse = await fetch('https://raw.githubusercontent.com/alititi-jackie/openaa-ui/' + revision + '/privacy.json');
if (!privacyResponse.ok) throw new Error('Shared privacy copy unavailable: ' + privacyResponse.status);
await writeFile(new URL('../data/openaa-privacy.json', import.meta.url), JSON.stringify(await privacyResponse.json(), null, 2) + '\n');
