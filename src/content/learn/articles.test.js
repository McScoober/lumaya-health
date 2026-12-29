import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { LEARN_ARTICLE_BY_SLUG, LEARN_ARTICLES, resolveLearnArticleSlug, visibleLearnArticles } from './articles.js'
import { QUICK_GUIDES } from './quickGuides.js'

const BLOCK_TYPES = new Set(['p', 'h2', 'list', 'compare', 'callout', 'askDoctor', 'tracked'])
const REQUIRED_LAUNCH_ARTICLES = [
  'period-101', 'your-cycle', 'whats-normal', 'painful-periods', 'heavy-periods',
  'irregular-missing-periods', 'acne-hair-hormones', 'pms-pmdd', 'pmos',
  'endometriosis', 'cycle-and-sport', 'food-and-your-cycle', 'talking-to-your-doctor',
]

test('every Learn article has valid structure, sources, and review metadata', () => {
  for (const article of LEARN_ARTICLES) {
    assert.match(article.slug, /^[a-z0-9-]+$/)
    assert.ok(article.title)
    assert.ok(article.summary)
    assert.ok(article.blocks.length > 0)
    assert.ok(article.blocks.every((block) => BLOCK_TYPES.has(block.type)))
    assert.ok(article.sources.length >= 2, `${article.slug} needs at least two sources`)
    assert.ok(article.sources.every((source) => source.org && source.title && source.url.startsWith('https://') && source.accessed))
    assert.ok(article.reviewedBy)
    assert.match(article.reviewedAt, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(article.nextReviewAt, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(article.version)
    assert.ok(!JSON.stringify(article).includes('—'), `${article.slug} contains an em dash`)
    assert.ok(article.related.every((slug) => LEARN_ARTICLE_BY_SLUG[slug]), `${article.slug} has a missing related article`)
  }
})

test('all P2 launch articles are enabled', () => {
  for (const slug of REQUIRED_LAUNCH_ARTICLES) {
    assert.equal(LEARN_ARTICLE_BY_SLUG[slug]?.launch, true, `${slug} is not launch-ready in the content model`)
  }
})

test('quick answers have distinct topics, brief answers, extra detail and a source for every question', () => {
  assert.deepEqual(QUICK_GUIDES.map(guide => guide.id).sort(), ['body', 'periods', 'skin', 'tiredness'])
  const available = visibleLearnArticles({ profile: { trackingModules: { food: false } } })
  for (const guide of QUICK_GUIDES) {
    assert.ok(available.some(article => article.slug === guide.article), guide.title)
    assert.ok(guide.questions.length >= 3)
    assert.equal(new Set(guide.questions.map(item => item.title)).size, guide.questions.length)
    for (const item of guide.questions) {
      assert.match(item.title, /\?$/)
      assert.ok(item.answer.trim() && item.answer.length <= 160, item.title)
      assert.ok(item.more.trim() && item.more !== item.answer, item.title)
      assert.ok(item.source.label)
      assert.equal(new URL(item.source.url).protocol, 'https:')
    }
  }
})

test('reported Sleep and Acne article URLs resolve to live articles', () => {
  const routes = {
    'sleep-and-pain': 'sleep-and-pain',
    'sleep-energy-and-pain': 'sleep-and-pain',
    'art-sleep-pain': 'sleep-and-pain',
    'acne-hair-hormones': 'acne-hair-hormones',
    'acne-and-your-cycle': 'acne-hair-hormones',
    'art-acne-cycle': 'acne-hair-hormones',
  }

  for (const [route, expected] of Object.entries(routes)) {
    const resolved = resolveLearnArticleSlug(route)
    assert.equal(resolved, expected)
    assert.equal(LEARN_ARTICLE_BY_SLUG[resolved]?.launch, true)
  }
})

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(fullPath)
    return /\.(js|jsx)$/.test(entry.name) ? [fullPath] : []
  })
}

function withoutComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

test('diagnostic and clinical condition labels stay inside Learn UI copy', () => {
  const srcRoot = path.resolve(process.cwd(), 'src')
  const excluded = [path.join('content', 'learn'), path.join('screens', 'Learn.jsx')]
  const restricted = /\b(PMOS|PCOS|endometriosis|PMDD|adenomyosis|von Willebrand|bleeding disorder|dysmenorrhea|amenorrhea|heavy menstrual bleeding)\b/i

  for (const article of LEARN_ARTICLES.filter(item => item.supportLabel)) {
    assert.equal(article.category, 'noticing')
    assert.doesNotMatch(article.supportLabel, restricted, `use a symptom label for ${article.slug} in Support`)
  }

  for (const file of sourceFiles(srcRoot)) {
    const relative = path.relative(srcRoot, file)
    if (excluded.some((entry) => relative.startsWith(entry))) continue
    assert.doesNotMatch(withoutComments(fs.readFileSync(file, 'utf8')), restricted, `restricted health label found in ${relative}`)
  }
})
