const test = require('node:test')
const assert = require('node:assert/strict')

const { certificateTemplatePath } = require('../services/certificate-service')
const { resolveLocalPdfPath } = require('../services/report-service')

test('accepts only server-managed certificate template keys', () => {
  assert.equal(
    certificateTemplatePath('backend/uploads/certificate-templates/template.pdf'),
    'backend/uploads/certificate-templates/template.pdf',
  )
  assert.throws(() => certificateTemplatePath('../../.env'), /server-managed certificate template/)
  assert.throws(() => certificateTemplatePath('https://169.254.169.254/latest/meta-data'), /server-managed certificate template/)
  assert.throws(() => certificateTemplatePath('C:\\secrets.pdf'), /server-managed certificate template/)
})

test('resolves certificate templates only inside the managed upload directory', () => {
  assert.ok(resolveLocalPdfPath('backend/uploads/certificate-templates/template.pdf'))
  assert.equal(resolveLocalPdfPath('../../package.json'), null)
  assert.equal(resolveLocalPdfPath('https://example.test/template.pdf'), null)
})
