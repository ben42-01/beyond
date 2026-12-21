// A token without push access: stars and releases still come in, and the dashboard says plainly why traffic doesn't.
const path = require('path')
module.exports = async (h) => {
  await h.until(() => h.js(`!!document.querySelector('[data-testid=welcome]')`))
  await h.setValue('#ws', path.join(h.tmp, 'workspace'))
  await h.click('button', 'Use this folder')
  await h.until(() => h.js(`!!document.querySelector('[data-testid=add-project]')`))
  await h.setValue('[data-testid=repo-input]', 'acme/widget')
  await h.click('button', 'Look it up')
  await h.until(() => h.js(`!!document.querySelector('[data-testid=add-confirm]')`))
  await h.click('[data-testid=add-confirm]')
  await h.until(async () => (await h.text('[data-testid=status]')).includes('Measured today'), 10000)
  await h.wait(300)
  h.expect((await h.text('[data-stage=star] .value')) === '3', 'stars still measured')
  h.expect((await h.text('[data-stage=visit] .value')) === 'not measured', 'Visit says not measured, not 0')
  h.expect((await h.text('[data-testid=problems]')).includes('only to people who can push'), 'explains why traffic is missing')
  await h.shot('0-no-traffic')
}
module.exports.env = { FAKE_GH_NO_TRAFFIC: '1' }
