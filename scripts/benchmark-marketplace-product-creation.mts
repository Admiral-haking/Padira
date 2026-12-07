type FixtureSample = {
  enqueue: number;
  firstResponse: number;
  readback: number;
};

function fixtureSamples(count: number): FixtureSample[] {
  return Array.from({ length: count }, (_, index) => {
    const jitter = index % 7;
    return {
      enqueue: 18 + jitter * 2,
      firstResponse: 180 + (index % 5) * 11,
      readback: 420 + (index % 9) * 17,
    };
  });
}

function summarize(samples: FixtureSample[], key: keyof FixtureSample) {
  const values = samples.map((sample) => sample[key]).sort((a, b) => a - b);
  const percentile = (rank: number) =>
    values[Math.min(values.length - 1, Math.ceil(rank * values.length) - 1)]!;
  return {
    count: values.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
  };
}

const count = Math.max(5, Number(process.env.MARKETPLACE_BENCHMARK_SAMPLES ?? 50));
const samples = fixtureSamples(count);
console.log(
  JSON.stringify(
    {
      fixture: true,
      externalRequests: 0,
      mutations: 0,
      samples: count,
      workload: {
        independentVendors: 2,
        sharedVendor: 1,
        provider: 'mock-fixture',
      },
      metrics: {
        enqueueLagMs: summarize(samples, 'enqueue'),
        timeToFirstResponseMs: summarize(samples, 'firstResponse'),
        readbackDurationMs: summarize(samples, 'readback'),
      },
      note: 'Fixture-only timing model; not a production or marketplace latency measurement.',
    },
    null,
    2,
  ),
);
