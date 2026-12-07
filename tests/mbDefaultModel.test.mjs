// The SMB model ticked by default: RACMO in Antarctica (Amundsen Sea annual velocity), its all-Antarctica SMB series
// RACMO's; MAR in Greenland (annual velocity).
import { openViewer, catalogs, check, sleep, finish } from './lib.mjs';

const until = async (p, fn, secs = 120) => { for (let i = 0; i < secs; i++) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(1000); } return false; };
const ticked = p => p.$$eval('#mbModel_mar, #mbModel_racmo', b => b.map(x => x.checked));
{
  const { browser, page: p } = await openViewer(catalogs.aseAnnual);
  await p.$eval('#mbSec', e => { e.open = true; });
  await until(p, () => window.grimpViewer.mb().loaded);
  check('Antarctica: RACMO ticked, MAR not', JSON.stringify(await ticked(p)) === '[false,true]', await ticked(p));
  await until(p, () => window.grimpViewer.mb().series.some(s => s.key === 'all' && s.v.startsWith('smb')), 60);
  const vs = (await p.evaluate(() => window.grimpViewer.mb().series)).filter(s => s.key === 'all' && s.v.startsWith('smb')).map(s => s.v);
  check('Antarctica: all of Antarctica\'s SMB is RACMO\'s only', vs.join() === 'smb:racmo', vs);
  await browser.close();
}
{
  const { browser, page: p } = await openViewer(catalogs.glAnnual);
  await p.$eval('#mbSec', e => { e.open = true; });
  await until(p, () => window.grimpViewer.mb().loaded);
  check('Greenland: MAR ticked, RACMO not', JSON.stringify(await ticked(p)) === '[true,false]', await ticked(p));
  await finish(browser);
}
