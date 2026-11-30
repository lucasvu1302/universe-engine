import { describe, it, expect } from 'vitest';
import { readRepoFile, existsInRepo } from '@/tests/helpers/repoPaths';

function readDeployFile(relPath: string): string {
  expect(existsInRepo(relPath), `Missing expected deploy file: ${relPath}`).toBe(true);
  return readRepoFile(relPath);
}

function assertMinSemverWithinMajor(
  specifier: string | undefined,
  [minMajor, minMinor, minPatch]: readonly [number, number, number]
): void {
  expect(specifier).toBeDefined();
  const match = /^[~^]?(\d+)\.(\d+)\.(\d+)/.exec(specifier ?? '');
  expect(match, `Invalid semver specifier: ${String(specifier)}`).not.toBeNull();
  const [, maj, min, pat] = match!;
  const major = Number(maj);
  const minor = Number(min);
  const patch = Number(pat);
  expect(major, `Expected major ${minMajor} for ${specifier}`).toBe(minMajor);
  const meetsFloor =
    minor > minMinor || (minor === minMinor && patch >= minPatch);
  expect(
    meetsFloor,
    `Expected ${specifier} to be >= ${minMajor}.${minMinor}.${minPatch}`
  ).toBe(true);
}

const DEPLOY_FILES = [
  'Dockerfile',
  '.dockerignore',
  'docker/nginx.conf',
  'deploy/docker-compose.yml',
  'deploy/nginx-vhost-http.conf',
  'deploy/nginx-vhost.conf',
  '.github/workflows/docker-publish.yml',
  '.github/dependabot.yml',
] as const;

describe('Docker, GHCR CI & VPS Deployment Configuration (SPEC-008 T1)', () => {
  it('R1/U1: Dockerfile uses multi-stage node:26-alpine -> nginx:1.30-alpine non-root port 8080 with /healthz', () => {
    const dockerfile = readDeployFile('Dockerfile');

    expect(dockerfile).toMatch(/^FROM\s+node:26-alpine\s+AS\s+builder/im);
    expect(dockerfile).toMatch(/pnpm@12\.23\.0/);
    expect(dockerfile).toMatch(/COPY\s+package\.json\s+pnpm-workspace\.yaml\s+pnpm-lock\.yaml\s+\.\//);
    expect(dockerfile).toMatch(/pnpm\s+install\s+--frozen-lockfile/);
    expect(dockerfile).toMatch(/pnpm\s+build/);
    expect(dockerfile).toMatch(/^FROM\s+nginx:1\.30-alpine/im);
    expect(dockerfile).toMatch(/COPY\s+docker\/nginx\.conf\s+\/etc\/nginx\/nginx\.conf/);
    expect(dockerfile).toMatch(/COPY\s+--from=builder\s+--chown=nginx:nginx\s+\/app\/dist\s+\/usr\/share\/nginx\/html/);
    expect(dockerfile).toMatch(/^USER\s+nginx$/m);
    expect(dockerfile).toMatch(/^EXPOSE\s+8080$/m);
    expect(dockerfile).toMatch(/^HEALTHCHECK[\s\S]*http:\/\/127\.0\.0\.1:8080\/healthz/m);
  });

  it('R1/R3.b/U2: .dockerignore excludes build artifacts, tests, deploy configs, macOS clutter, and env secrets', () => {
    const dockerignore = readDeployFile('.dockerignore');
    const lines = dockerignore
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));

    const requiredExcludes = [
      'node_modules',
      'dist',
      'dist-ssr',
      '.git',
      '.github',
      'deploy',
      'e2e',
      'test-results',
      'playwright-report',
      'coverage',
      '.pnpm-store',
      '.vite',
      '*.tsbuildinfo',
      '.DS_Store',
      '.env*',
    ];

    for (const pattern of requiredExcludes) {
      expect(lines, `.dockerignore missing exclusion: ${pattern}`).toContain(pattern);
    }
  });

  it('R1/R1.a/R1.b: docker/nginx.conf supports read-only filesystem, SPA fallback, gzip, cache rules, and retains all 3 security headers in every location with add_header', () => {
    const nginxConf = readDeployFile('docker/nginx.conf');

    // Read-only filesystem paths & container stdio logging
    expect(nginxConf).toMatch(/pid\s+\/tmp\/nginx\.pid;/);
    expect(nginxConf).toMatch(/client_body_temp_path\s+\/tmp\/client_temp;/);
    expect(nginxConf).toMatch(/proxy_temp_path\s+\/tmp\/proxy_temp;/);
    expect(nginxConf).toMatch(/fastcgi_temp_path\s+\/tmp\/fastcgi_temp;/);
    expect(nginxConf).toMatch(/uwsgi_temp_path\s+\/tmp\/uwsgi_temp;/);
    expect(nginxConf).toMatch(/scgi_temp_path\s+\/tmp\/scgi_temp;/);
    expect(nginxConf).toMatch(/access_log\s+\/dev\/stdout/);
    expect(nginxConf).toMatch(/error_log\s+\/dev\/stderr/);

    // Unprivileged listener, relative redirects (no internal :8080 leak) & gzip
    expect(nginxConf).toMatch(/listen\s+8080;/);
    expect(nginxConf).not.toMatch(/listen\s+80;/);
    expect(nginxConf).toMatch(/absolute_redirect\s+off;/);
    expect(nginxConf).toMatch(/gzip\s+on;/);
    expect(nginxConf).toMatch(/application\/javascript/);

    // Healthcheck, SPA fallback & cache headers (long-TTL public caches MUST omit `always` so 404/5xx are never cached)
    expect(nginxConf).toMatch(/location\s+=\s*\/healthz\s*\{[\s\S]*?return\s+200\s+"ok\\n";/);
    expect(nginxConf).toMatch(/try_files\s+\$uri\s+\$uri\/\s+\/index\.html;/);
    expect(nginxConf).toMatch(/location\s+\^~\s+\/assets\/\s*\{[\s\S]*?add_header\s+Cache-Control\s+"public, max-age=31536000, immutable";/);
    expect(nginxConf).not.toMatch(/Cache-Control\s+"public,[^"]*"\s+always;/);
    expect(nginxConf).toMatch(/location\s+\^~\s+\/textures\/\s*\{[\s\S]*?add_header\s+Cache-Control\s+"public, max-age=2592000";/);

    // Security headers must be present at server level AND repeated in every location block that uses add_header
    const requiredSecurityHeaders = [
      /add_header\s+X-Content-Type-Options\s+"nosniff"\s+always;/,
      /add_header\s+X-Frame-Options\s+"SAMEORIGIN"\s+always;/,
      /add_header\s+Referrer-Policy\s+"strict-origin-when-cross-origin"\s+always;/,
    ];

    for (const hdr of requiredSecurityHeaders) {
      expect(nginxConf).toMatch(hdr);
    }

    const locationBlocks = nginxConf.match(/location[^{]*\{[^}]*\}/g) ?? [];
    expect(locationBlocks.length).toBeGreaterThanOrEqual(4);

    for (const block of locationBlocks) {
      if (/add_header\s+/.test(block)) {
        for (const hdr of requiredSecurityHeaders) {
          expect(block, `location block with add_header dropped security header:\n${block}`).toMatch(hdr);
        }
      }
    }
  });

  it('R2/R2.a/R2.b/R3.a: GitHub Actions workflow pins Node 26 + pnpm 12.23.0 + latest v7/v6/v4 actions in verify and gates linux/amd64 GHCR push via needs: verify', () => {
    const workflow = readDeployFile('.github/workflows/docker-publish.yml');

    expect(workflow).toMatch(/branches:\s*\n\s*-\s*main|branches:\s*\[\s*main\s*\]/);
    expect(workflow).toMatch(/workflow_dispatch:/);
    expect(workflow).toMatch(/verify:/);
    expect(workflow).toMatch(/actions\/checkout@v7/);
    expect(workflow).toMatch(/actions\/setup-node@v7/);
    expect(workflow).toMatch(/node-version:\s*['"]?26['"]?/);
    expect(workflow).toMatch(/pnpm\/action-setup@v6/);
    expect(workflow).toMatch(/version:\s*['"]?12\.23\.0['"]?/);
    expect(workflow).toMatch(/pnpm\s+install\s+--frozen-lockfile/);
    expect(workflow).toMatch(/pnpm\s+typecheck/);
    expect(workflow).toMatch(/pnpm\s+lint/);
    expect(workflow).toMatch(/pnpm\s+test/);

    expect(workflow).toMatch(/build-and-push:/);
    expect(workflow).toMatch(/needs:\s*verify/);
    expect(workflow).toMatch(/docker\/setup-buildx-action@v4/);
    expect(workflow).toMatch(/docker\/login-action@v4/);
    expect(workflow).toMatch(/docker\/metadata-action@v6/);
    expect(workflow).toMatch(/docker\/build-push-action@v7/);
    expect(workflow).toMatch(/contents:\s*read/);
    expect(workflow).toMatch(/packages:\s*write/);
    expect(workflow).toMatch(/registry:\s*ghcr\.io/);
    expect(workflow).toMatch(/secrets\.GITHUB_TOKEN/);
    expect(workflow).toMatch(/ghcr\.io\/lucasvu1302\/universe-engine/);
    expect(workflow).toMatch(/platforms:\s*linux\/amd64/);
    expect(workflow).toMatch(/type=sha,prefix=sha-/);
    expect(workflow).toMatch(/type=raw,value=latest/);
  });

  it('R3/R3.a/U1: deploy/docker-compose.yml runs hardened loopback-only container pulling GHCR latest', () => {
    const compose = readDeployFile('deploy/docker-compose.yml');

    expect(compose).toMatch(/image:\s*ghcr\.io\/lucasvu1302\/universe-engine:latest/);
    expect(compose).toMatch(/container_name:\s*universe-engine/);
    expect(compose).toMatch(/restart:\s*unless-stopped/);
    expect(compose).toMatch(/["']127\.0\.0\.1:18210:8080["']/);
    expect(compose).toMatch(/read_only:\s*true/);
    expect(compose).toMatch(/tmpfs:\s*\n\s*-\s*\/tmp\s*\n\s*-\s*\/var\/cache\/nginx/);
    expect(compose).toMatch(/no-new-privileges:true/);
    expect(compose).toMatch(/cap_drop:\s*\n\s*-\s*ALL/);
    expect(compose).toMatch(/driver:\s*json-file/);
    expect(compose).toMatch(/max-size:\s*["']10m["']/);
    expect(compose).toMatch(/max-file:\s*["']3["']/);
    expect(compose).not.toMatch(/env_file:/);
  });

  it('R3/R3.a/R4.b: deploy/nginx-vhost-http.conf is a safe Phase 1 HTTP-only bootstrap without ssl_certificate', () => {
    const httpVhost = readDeployFile('deploy/nginx-vhost-http.conf');

    expect(httpVhost).toMatch(/listen\s+80;/);
    expect(httpVhost).toMatch(/listen\s+\[::\]:80;/);
    expect(httpVhost).toMatch(/server_name\s+universe\.lucasvu\.io\.vn;/);
    expect(httpVhost).toMatch(/location\s+\/\.well-known\/acme-challenge\/\s*\{[\s\S]*?root\s+\/var\/www\/certbot;/);
    expect(httpVhost).toMatch(/proxy_pass\s+http:\/\/127\.0\.0\.1:18210;/);
    expect(httpVhost).not.toMatch(/ssl_certificate/);
    expect(httpVhost).not.toMatch(/listen\s+443/);
  });

  it('R3/R3.a: deploy/nginx-vhost.conf configures HTTPS TLS 1.2/1.3, Cloudflare real-IP, and avoids duplicating container security headers', () => {
    const httpsVhost = readDeployFile('deploy/nginx-vhost.conf');

    expect(httpsVhost).toMatch(/server_name\s+universe\.lucasvu\.io\.vn;/);
    expect(httpsVhost).toMatch(/return\s+301\s+https:\/\/\$host\$request_uri;/);
    expect(httpsVhost).toMatch(/listen\s+443\s+ssl;/);
    expect(httpsVhost).toMatch(/http2\s+on;/);
    expect(httpsVhost).toMatch(/ssl_certificate\s+\/etc\/letsencrypt\/live\/universe\.lucasvu\.io\.vn\/fullchain\.pem;/);
    expect(httpsVhost).toMatch(/ssl_certificate_key\s+\/etc\/letsencrypt\/live\/universe\.lucasvu\.io\.vn\/privkey\.pem;/);
    expect(httpsVhost).toMatch(/ssl_protocols\s+TLSv1\.2\s+TLSv1\.3;/);
    expect(httpsVhost).toMatch(/set_real_ip_from\s+173\.245\.48\.0\/20;/);
    expect(httpsVhost).toMatch(/set_real_ip_from\s+2c0f:f248::\/32;/);
    expect(httpsVhost).toMatch(/real_ip_header\s+CF-Connecting-IP;/);
    expect(httpsVhost).toMatch(/proxy_pass\s+http:\/\/127\.0\.0\.1:18210;/);

    // Container owns security headers so edge proxy must not duplicate them
    expect(httpsVhost).not.toMatch(/X-Content-Type-Options/i);
    expect(httpsVhost).not.toMatch(/X-Frame-Options/i);
    expect(httpsVhost).not.toMatch(/Referrer-Policy/i);
  });

  it('R1/R1.b: package.json, eslint.config.js, tsconfig, and setup.ts enforce Node >=26, pnpm >=12.23, upgraded packages, and TypeScript <6.1 guard', () => {
    const pkg = JSON.parse(readDeployFile('package.json')) as {
      engines?: { node?: string };
      devEngines?: { packageManager?: { version?: string } };
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(pkg.engines?.node).toBe('>=26.0.0');
    expect(pkg.devEngines?.packageManager?.version).toBe('>=12.23.0');

    assertMinSemverWithinMajor(pkg.dependencies.react, [19, 3, 1]);
    assertMinSemverWithinMajor(pkg.dependencies['react-dom'], [19, 3, 1]);
    assertMinSemverWithinMajor(pkg.dependencies.three, [0, 187, 0]);
    assertMinSemverWithinMajor(pkg.dependencies['three-mesh-bvh'], [0, 10, 0]);
    assertMinSemverWithinMajor(pkg.dependencies['@react-three/fiber'], [9, 8, 2]);
    assertMinSemverWithinMajor(pkg.dependencies['@react-three/drei'], [10, 7, 9]);
    assertMinSemverWithinMajor(pkg.dependencies['@react-three/postprocessing'], [3, 2, 2]);
    assertMinSemverWithinMajor(pkg.dependencies.postprocessing, [6, 39, 6]);
    assertMinSemverWithinMajor(pkg.dependencies['lucide-react'], [1, 84, 0]);
    assertMinSemverWithinMajor(pkg.dependencies.zustand, [5, 1, 0]);

    assertMinSemverWithinMajor(pkg.devDependencies.typescript, [6, 0, 3]);
    expect(pkg.devDependencies.typescript).not.toMatch(/6\.[1-9]\.|7\./);
    assertMinSemverWithinMajor(pkg.devDependencies.eslint, [10, 16, 0]);
    assertMinSemverWithinMajor(pkg.devDependencies['@eslint/js'], [10, 0, 1]);
    assertMinSemverWithinMajor(pkg.devDependencies['typescript-eslint'], [8, 74, 0]);
    assertMinSemverWithinMajor(pkg.devDependencies.vitest, [5, 1, 2]);
    assertMinSemverWithinMajor(pkg.devDependencies.jsdom, [31, 0, 1]);
    assertMinSemverWithinMajor(pkg.devDependencies['@testing-library/jest-dom'], [8, 0, 0]);
    assertMinSemverWithinMajor(pkg.devDependencies.vite, [8, 4, 0]);
    assertMinSemverWithinMajor(pkg.devDependencies['@playwright/test'], [1, 65, 1]);

    const eslintConfig = readDeployFile('eslint.config.js');
    expect(eslintConfig).toMatch(/from\s+['"]eslint\/config['"]/);
    expect(eslintConfig).toContain('defineConfig(');
    expect(eslintConfig).not.toContain('tseslint.config(');

    const setupTs = readDeployFile('src/tests/setup.ts');
    expect(setupTs).toContain("'@testing-library/jest-dom/vitest'");

    const tsconfig = JSON.parse(readDeployFile('tsconfig.json')) as { compilerOptions?: { types?: string[] } };
    const tsconfigNode = JSON.parse(readDeployFile('tsconfig.node.json')) as { compilerOptions?: { types?: string[] } };
    expect(tsconfig.compilerOptions?.types).toContain('node');
    expect(tsconfigNode.compilerOptions?.types).toContain('node');
  });

  it('R3/R3.a/R3.b: .github/dependabot.yml configures weekly grouped updates with cooldown for npm, docker, and github-actions and blocks typescript >= 6.1.0', () => {
    const dependabot = readDeployFile('.github/dependabot.yml');

    expect(dependabot).toMatch(/^version:\s*2\b/m);
    expect(dependabot).toMatch(/package-ecosystem:\s*['"]?npm['"]?/);
    expect(dependabot).toMatch(/package-ecosystem:\s*['"]?docker['"]?/);
    expect(dependabot).toMatch(/package-ecosystem:\s*['"]?github-actions['"]?/);
    expect(dependabot).not.toMatch(/package-ecosystem:\s*['"]?pnpm['"]?/);

    expect(dependabot).toMatch(/interval:\s*['"]?weekly['"]?/);
    expect(dependabot).toMatch(/day:\s*['"]?monday['"]?/);
    expect(dependabot).toMatch(/timezone:\s*['"]?Asia\/Ho_Chi_Minh['"]?/);
    expect(dependabot).toMatch(/cooldown:/);
    expect(dependabot).toMatch(/default-days:\s*5\b/);
    expect(dependabot).toMatch(/semver-major-days:\s*7\b/);
    expect(dependabot).toMatch(/semver-minor-days:\s*5\b/);
    expect(dependabot).toMatch(/semver-patch-days:\s*3\b/);
    expect(dependabot).toMatch(/open-pull-requests-limit:\s*5\b/);
    expect(dependabot).toMatch(/open-pull-requests-limit:\s*3\b/);
    expect(dependabot).toMatch(/groups:/);
    expect(dependabot).toContain('three-and-r3f:');
    expect(dependabot).toContain('react-and-ui:');
    expect(dependabot).toContain('dev-tooling:');
    expect(dependabot).toContain('docker-images:');
    expect(dependabot).toContain('github-actions:');
    expect(dependabot).toMatch(/prefix:\s*['"]?chore\(deps\)['"]?/);
    expect(dependabot).toMatch(/prefix-development:\s*['"]?chore\(deps-dev\)['"]?/);
    expect(dependabot).not.toMatch(/include:\s*['"]?scope['"]?/);
    expect(dependabot).toMatch(/prefix:\s*['"]?chore\(docker\)['"]?/);
    expect(dependabot).toMatch(/prefix:\s*['"]?chore\(ci\)['"]?/);
    expect(dependabot).toMatch(/dependency-name:\s*['"]?typescript['"]?/);
    expect(dependabot).toMatch(/>=\s*6\.1\.0/);
  });

  it('R3.b (neg): none of the 8 deploy or CI files leak secrets or expose 0.0.0.0:18210', () => {
    const forbiddenPatterns = [
      /ghp_[A-Za-z0-9]{20,}/,
      /github_pat_[A-Za-z0-9_]{20,}/,
      /AKIA[0-9A-Z]{16}/,
      /BEGIN\s+(RSA|EC|OPENSSH|PRIVATE)\s+KEY/,
      /0\.0\.0\.0:18210/,
      /(?<![A-Z0-9_])(PAT|TOKEN|PASSWORD)\s*[:=]\s*['"]?[A-Za-z0-9_-]{12,}/,
    ];

    for (const relPath of DEPLOY_FILES) {
      const content = readDeployFile(relPath);
      for (const pattern of forbiddenPatterns) {
        expect(content, `Forbidden pattern ${pattern} matched in ${relPath}`).not.toMatch(pattern);
      }
    }
  });
});
