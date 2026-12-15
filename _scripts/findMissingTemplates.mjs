import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { load as loadYaml } from 'js-yaml'

const localesPath = join(import.meta.dirname, '..', 'static', 'locales')
const defaultLocale = 'en-US.yaml'

const errors = [

]

const defaultData = loadYaml(readFileSync(`${localesPath}/${defaultLocale}`, { encoding: 'utf-8' }))
if (defaultData === null || typeof defaultData !== 'object' || Array.isArray(defaultData)) {
  throw new Error(`${defaultLocale} must contain a YAML object`)
}
const defaultKeys = Object.keys(defaultData)

const filesInLocaleDir = readdirSync(localesPath)

for (const file of filesInLocaleDir) {
  if (file !== defaultLocale && file.endsWith('.yaml')) {
    const fileData = loadYaml(readFileSync(`${localesPath}/${file}`, { encoding: 'utf-8' }))
    if (fileData === null || typeof fileData !== 'object' || Array.isArray(fileData)) {
      throw new Error(`${file} must contain a YAML object`)
    }
    const fileDataKeys = Object.keys(fileData)
    addErrors(defaultData, fileData, defaultKeys, fileDataKeys, file)
  }
}

writeFileSync('locale-errors.json', JSON.stringify(errors, null, 2))

if (errors.length > 0) {
  console.error(errors)
} else {
  console.log('no issues found')
}

/**
 * @param {unknown} originalData - data from en-US converted to a JavaScript object
 * @param {unknown} newData - data from the file we are analyzing converted to a JavaScript object
 * @param {string[]} originalKeys - keys from en-US file
 * @param {string[]} newKeys - keys from the file we are currently analyzing
 * @param {string} file - the file we are currently analyzing
 */
function addErrors(originalData, newData, originalKeys, newKeys, file) {
  newKeys.forEach(newKey => {
    if (originalKeys.includes(newKey)) {
      const originalValue = originalData?.[newKey]
      const newValue = newData?.[newKey]

      if (originalValue !== null && typeof originalValue === 'object') {
        if (newValue === null || typeof newValue !== 'object') {
          return
        }
        addErrors(
          originalValue,
          newValue,
          Object.keys(originalValue),
          Object.keys(newValue),
          file
        )
      } else if (isMissingInterpolation(originalData[newKey], newData[newKey])) {
        errors.push({ fileName: file, error: 'value is missing a template or has an extra template', key: newKey, defaultValue: originalData[newKey], value: newData[newKey] })
      }
    } else {
      // The key doesn't exist in the en-US file but exists in current yaml file.
      // We should go through this eventually but it's not as important as invalid templates

      // errors.push({ fileName: file, error: 'extra key found', key: fdk })
    }
  })
}

/**
 *
 * @param {unknown} defaultValue
 * @param {unknown} otherValue
 */
function isMissingInterpolation(defaultValue, otherValue) {
  if (typeof defaultValue !== 'string' || typeof otherValue !== 'string' ||
    otherValue === '') {
    // not translated yet, we don't care
    return false
  }
  const defaultMatches = Array.from(new Set(defaultValue.match(/{[^}]*}/g) ?? [])).sort()
  const otherMatches = Array.from(new Set(otherValue.match(/{[^}]*}/g) ?? [])).sort()

  return JSON.stringify(defaultMatches) !== JSON.stringify(otherMatches)
}
