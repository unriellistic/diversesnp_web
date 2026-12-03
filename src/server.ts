import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import Fastify from 'fastify';
import FastifyVite from '@fastify/vite';
// TypeBox for schema validation of request data
import { Type } from '@fastify/type-provider-typebox'
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'


// #region server setup
const fastify = Fastify().withTypeProvider<TypeBoxTypeProvider>();
const sqlite = new DatabaseSync('diversesnp.db', { readOnly: true });
const isDev = process.argv.includes('--dev');

await fastify.register(FastifyVite, {
  root: resolve(import.meta.dirname, '..'), // where to look for vite.config.js
  dev: isDev,
  spa: true,
  // index.html uses HTML comment placeholders (<!--text-->, <!--ts_script-->)
  // which Vite's build parser ignores, so they survive into dist/client/index.html
  // unchanged; we fill them in at request time in both dev and production.
  createHtmlFunction(source, scope, config) {
    // @ts-expect-error
    return ({ts_route, text, data}) => {
      // data, when present, is injected as a global the page script can read
      const dataScript = data !== undefined
        ? `<script>window.__TRIAL_DATA__ = ${JSON.stringify(data)};</script>`
        : '';
      return source
        .replace('<!--text-->', text)
        .replace('<!--ts_script-->',
          dataScript +
          `<script type="module" src="/${ts_route}${isDev ? '.ts' : '.js'}"></script>`);
    }
  }
});
// #endregion


// #region routes
fastify.get('/', (req, reply) => {
  reply.type('text/html');
  return reply.html({
    ts_route: 'main',
    text: `<p>A graph of human genetic diversity. Each point represents an individual, with their position on the map calculated from their DNA, and their color representing their ancestry.</p>
    <p>The amount of genetic variation represented in each axis is shown in the axis labels.</p>
    <p>Hover over a point or label to highlight it.</p>`
  });
});

fastify.get('/test1', (req, reply) => {
  reply.type('text/html');
  return reply.html({
    ts_route: 'control',
    text: `<p>A graph of human genetic diversity. Each point represents an individual, with their position on the map calculated from their DNA, and their color representing their ancestry.</p>
    <p>The amount of genetic variation represented in each axis is shown in the axis labels.</p>
    <p>Hover over a point or label to highlight it.</p>`
  });
});

fastify.get('/test2', (req, reply) => {
  reply.type('text/html');
  return reply.html({
    ts_route: 'test_colors',
    text: `<p>A graph of human genetic diversity. Each point represents an individual, with their position on the map calculated from their DNA, and their color representing their ancestry.</p>
    <p>The amount of genetic variation represented in each axis is shown in the axis labels.</p>
    <p>Hover over a point or label to highlight it.</p>
    <p>Use the dropdown to toggle between a color scheme based on individual ancestries or large continental groups.</p>`
  });
});

fastify.get('/test3', (req, reply) => {
  reply.type('text/html');
  return reply.html({
    ts_route: 'test_continents',
    text: `<p>A graph of human genetic diversity. Each point represents an individual, with their position on the map calculated from their DNA, and their color representing their ancestry.</p>
    <p>The amount of genetic variation represented in each axis is shown in the axis labels.</p>
    <p>Hover over a point or label to highlight it.</p>
    <p>Use the dropdown to toggle between viewing the diversity of the whole world or individual continents.</p>`
  });
});

fastify.get('/test4', (req, reply) => {
  reply.type('text/html');
  return reply.html({ts_route: 'test_pcs',
    text: `<p>A graph of human genetic diversity. Each point represents an individual, with their position on the map calculated from their DNA, and their color representing their ancestry.</p>
    <p>The amount of genetic variation represented in each axis is shown in the axis labels.</p>
    <p>Hover over a point or label to highlight it.</p>
    <p>Use the dropdown to toggle between different dimensions of the data, which represent different aspects of diversity.</p>`
  });
});

// Trial participant assignment: the first visitor to /trial_navigation gets
// /test1, the second /test2, and so on, cycling. The assignment is stored in a
// cookie so each participant keeps the same test page across visits.
const TEST_ROUTES = ['/test1', '/test2', '/test3', '/test4'];
let participantCount = 0;

fastify.get('/trial_navigation', (req, reply) => {
  reply.type('text/html');

  // read the existing assignment from the cookie, if any
  const match = /(?:^|;\s*)trial_assignment=(\d+)/.exec(req.headers.cookie ?? '');
  let idx = match ? parseInt(match[1], 10) : NaN;
  if (!Number.isInteger(idx) || idx < 0 || idx >= TEST_ROUTES.length) {
    // new participant: assign the next test page and set the cookie (30 days)
    idx = participantCount++ % TEST_ROUTES.length;
    reply.header('Set-Cookie',
      `trial_assignment=${idx}; Path=/; Max-Age=2592000; SameSite=Lax`);
  }

  return reply.html({
    ts_route: 'navigation',
    text: "",
    data: { testUrl: TEST_ROUTES[idx] }
  });
})
// #endregion


// #region API routes
fastify.get('/api/pop_desc', (req, reply) => {
  const popToSuperPopMap = sqlite.prepare(
      'SELECT pop_id, super_pop_id, pop_name FROM pop_desc WHERE pop_id != \'\''
    ).all() as { pop_id: string; super_pop_id: string, pop_name: string }[]
  return reply.type("application/json").send(popToSuperPopMap);
});

fastify.get('/api/variation', (req, reply) => {
  const variation = sqlite.prepare(
    'SELECT * FROM variation ORDER BY subset, dim'
  ).all() as { subset: string, dim: number, value: number }[];

  return reply.type("application/json").send(variation);

  // group rows by subset, preserving dim order within each subset
  // const bySubset = new Map<string, number[]>();
  // for (const { subset, value } of variation) {
  //   const values = bySubset.get(subset);
  //   if (values) values.push(value);
  //   else bySubset.set(subset, [value]);
  // }

  // const csv = [...bySubset.entries()]
  //   .map(([subset, values]) => [subset, ...values].join(','))
  //   .join('\n');

  // return reply.type('text/csv').send(csv);
});

fastify.post('/api/data', {
  schema: {
    body: Type.Object({
      sample_ids: Type.Array(Type.String()),
      dims: Type.Array(Type.Number()),
    }),
  }
}, async (req, reply) => {  
  var sample_ids: string[] = req.body.sample_ids;
  const dims: number[] = req.body.dims;

  const result = [];

  const sampleToPop = sqlite.prepare(
    'SELECT pop_id FROM sample2pop WHERE sample_id = ?'
  );
  const pcaValue = sqlite.prepare(
    'SELECT value FROM pca WHERE sample_id = ? AND dim = ? AND subset = ?'
  );

  if (sample_ids.length === 0) {
    return reply.status(400).send({ error: 'No sample IDs provided' });
  }

  // if sample_ids contains "*", get all sample IDs from the database
  if (sample_ids.includes("*")) {
    const samples = sqlite.prepare(
      'SELECT sample_id FROM sample'
    ).all() as { sample_id: string }[];
    sample_ids = samples.map(sample => sample.sample_id);
  }

  // get pop to super pop mapping
  const popToSuperPopMap = new Map(
    (sqlite.prepare(
      'SELECT pop_id, super_pop_id FROM pop_desc'
    ).all() as { pop_id: string; super_pop_id: string }[])
      .map(row => [row.pop_id, row.super_pop_id])
  );


  for (const sample_id of sample_ids) {
    const samplePop = sampleToPop.get(sample_id) as
      | { pop_id: string }
      | undefined;
    if (!samplePop) continue;
    const super_pop_id = popToSuperPopMap.get(samplePop.pop_id) as string;

    const values: number[] = [];
    for (const dim of dims) {
      const row = pcaValue.get(sample_id, dim, "ALL") as
        | { value: unknown }
        | undefined;
      if (row) values.push(row.value as number);
    }

    result.push([sample_id, samplePop.pop_id, super_pop_id, "ALL", ...values]);

    // get subset-specific PCA data
    const subsetToPull = super_pop_id;
    const subsetValues: number[] = [];
    for (const dim of dims) {
      const row = pcaValue.get(sample_id, dim, subsetToPull) as
        | { value: unknown }
        | undefined;
      if (row) subsetValues.push(row.value as number);
    }
    result.push([sample_id, samplePop.pop_id, super_pop_id, subsetToPull, ...subsetValues]);
  }

  

  const csv = result
    .map(row => row.join(','))
    .join('\n');

  return reply.type('text/csv').send(csv);
});
// #endregion


// #region server start
await fastify.vite.ready();
await fastify.listen({ port: 3000, host: process.env.FASTIFY_ADDRESS ?? '127.0.0.1' });
// #endregion