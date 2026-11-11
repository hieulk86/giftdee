const assert = require('node:assert/strict'),
  { createMeshyAdapter } = require('./staging/meshy-adapter.cjs');
(async () => {
  const fixtureImage =
    'data:image/png;base64,' + require('node:fs').readFileSync('.staging/figurine-fixtures/portrait.png').toString('base64');
  let calls = 0;
  const fetchImpl = async (url, options) => {
    calls++;
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      assert.equal(body.ai_model, 'meshy-7.1');
      assert.equal(body.image_enhancement, false);
      return { ok: true, json: async () => ({ result: 'fixture-task-1' }) };
    }
    return {
      ok: true,
      json: async () => ({
        status: 'SUCCEEDED',
        progress: 100,
        model_urls: { glb: 'https://assets.meshy.ai/fixture/model.glb', stl: 'https://assets.meshy.ai/fixture/model.stl' },
      }),
    };
  };
  const off = createMeshyAdapter({ apiKey: 'fake', fetchImpl });
  await assert.rejects(off.create({ image: fixtureImage, consent: true }), /chưa được cấu hình/);
  assert.equal(calls, 0);
  const api = createMeshyAdapter({ apiKey: 'fake', allowPaid: true, fetchImpl });
  await assert.rejects(api.create({ image: fixtureImage }), /Chưa xác nhận/);
  assert.equal(calls, 0);
  await assert.rejects(api.inspect('../admin'), /không hợp lệ/);
  assert.equal(calls, 0);
  const task = await api.create({ image: fixtureImage, consent: true });
  assert.equal(task.taskId, 'fixture-task-1');
  const done = await api.inspect(task.taskId);
  assert.equal(done.status, 'SUCCEEDED');
  assert(done.files.glb && done.files.stl);
  assert.equal(calls, 2);
  const malicious = createMeshyAdapter({
    apiKey: 'fake',
    allowPaid: true,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        status: 'SUCCEEDED',
        model_urls: { glb: 'http://127.0.0.1/private', stl: 'https://assets.meshy.ai/model.stl' },
      }),
    }),
  });
  await assert.rejects(malicious.inspect('fixture-task-1'), /chưa được cho phép/);
  console.log(
    'PASS fake-provider tests: default disabled, consent gate, task ID validation, model params, GLB/STL completeness, private URL rejection. No live API calls or charges.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
