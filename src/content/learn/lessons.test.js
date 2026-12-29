import test from 'node:test'
import assert from 'node:assert/strict'
import { LESSONS, lessonExample, topicReads } from './lessons.js'
import { LEARN_ARTICLES, visibleLearnArticles } from './articles.js'
import { QUICK_GUIDES } from './quickGuides.js'

test('each topic offers a three-part lesson with sources and a matching guide', () => {
  assert.deepEqual(Object.keys(LESSONS), ['periods', 'skin', 'tiredness', 'body'])
  for (const [topic, lesson] of Object.entries(LESSONS)) {
    assert.ok(QUICK_GUIDES.some(guide => guide.id === topic))
    assert.ok(lesson.name && lesson.title)
    assert.equal(lesson.steps.length, 3)
    assert.ok(lesson.steps.every(([heading, copy]) => heading && copy))
    assert.ok(lesson.sources.length)
    for (const source of lesson.sources) {
      assert.ok(source.label)
      assert.equal(new URL(source.url).protocol, 'https:')
    }
  }
})

test('each topic shelf has a distinct, ordered selection of published reads', () => {
  const published = LEARN_ARTICLES.filter(article => article.launch)
  for (const [topic, lesson] of Object.entries(LESSONS)) {
    assert.ok(lesson.overview)
    assert.ok(lesson.reads.length > 0)
    assert.equal(new Set(lesson.reads).size, lesson.reads.length)
    assert.deepEqual(topicReads(topic, published).map(item => item.slug), lesson.reads)
  }
})

test('topic shelves respect the same reading preferences as the full library', () => {
  for (const profile of [{ trackingModules: { food: false } }, { hideFoodContent: true }, { sensitiveFoodMode: true }]) {
    const visible = visibleLearnArticles({ profile })
    for (const topic of Object.keys(LESSONS)) {
      const reads = topicReads(topic, visible)
      assert.ok(reads.length > 0)
      assert.ok(reads.every(item => !item.requiresFoodModule))
    }
  }
})

test('cycle lesson counts up to the day before the next start, including across months', () => {
  assert.equal(lessonExample('periods', 28).end, 'May 29')
  assert.equal(lessonExample('periods', 28).label, 'May 30')
  assert.equal(lessonExample('periods', 30).end, 'May 31')
  assert.equal(lessonExample('periods', 30).label, 'Jun 1')
  assert.equal(lessonExample('periods', 44).spoken, 'Jun 15, 44 days')
})

test('the bedtime example counts to a fixed 7 am wake-up across midnight', () => {
  assert.equal(lessonExample('tiredness', 1200).spoken, '8:00 pm, 11h in bed')
  assert.equal(lessonExample('tiredness', 1320).spoken, '10:00 pm, 9h in bed')
  assert.equal(lessonExample('tiredness', 1425).spoken, '11:45 pm, 7h 15m in bed')
  assert.equal(lessonExample('tiredness', 1440).spoken, '12:00 am, 7h in bed')
  assert.equal(lessonExample('tiredness', 1500).spoken, '1:00 am, 6h in bed')
})

test('every change to a lesson example includes a description of the illustration', () => {
  for (const [topic, { example }] of Object.entries(LESSONS)) {
    if (example.options) {
      example.options.forEach((_, i) => assert.ok(lessonExample(topic, i).caption))
    } else {
      for (let n = example.min; n <= example.max; n += example.step) {
        const { spoken, label } = lessonExample(topic, n)
        assert.ok(spoken.includes(label))
      }
    }
  }
})
