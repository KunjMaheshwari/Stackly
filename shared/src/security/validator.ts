export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ValidationLimits {
  maxFiles?: number;
  maxFileSizeBytes?: number;
}

const DEFAULT_MAX_FILES = 200;
const DEFAULT_MAX_FILE_SIZE = 512 * 1024; // 512 KB

const FORBIDDEN_MAVEN_PLUGINS = [
  'exec-maven-plugin',
  'maven-antrun-plugin',
  'gmavenplus-plugin',
  'groovy-maven-plugin',
  'wagon-maven-plugin',
  'docker-maven-plugin',
];

const FORBIDDEN_GRADLE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bRuntime\s*\.\s*getRuntime\s*\(/i, reason: 'Runtime.getRuntime() is not permitted in build scripts' },
  { pattern: /\bProcessBuilder\b/i, reason: 'ProcessBuilder is not permitted in build scripts' },
  { pattern: /\bexec\s*\{/i, reason: 'Arbitrary shell exec blocks are not permitted in build scripts' },
  { pattern: /\bcommandLine\b/i, reason: 'commandLine execution is not permitted in build scripts' },
  { pattern: /\.execute\s*\(/i, reason: 'Groovy String.execute() is not permitted in build scripts' },
];

export function isValidRelativePath(filePath: string): boolean {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.includes('\0')) return false;
  if (filePath.startsWith('/') || filePath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(filePath)) return false;

  const normalized = filePath.replace(/\\/g, '/');
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg === '' || seg === '.' || seg === '..') {
      return false;
    }
  }
  return true;
}

export function validateProjectFiles(
  files: Array<{ path: string; content: string }>,
  limits: ValidationLimits = {}
): ValidationResult {
  const errors: string[] = [];
  const maxFiles = limits.maxFiles ?? DEFAULT_MAX_FILES;
  const maxFileSizeBytes = limits.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE;

  if (!Array.isArray(files) || files.length === 0) {
    return { valid: false, errors: ['Project must contain at least one file.'] };
  }

  if (files.length > maxFiles) {
    errors.push(`Project exceeds maximum allowed file count (${maxFiles}).`);
  }

  const seen = new Set<string>();

  for (const file of files) {
    if (!isValidRelativePath(file.path)) {
      errors.push(`Invalid or unsafe file path: "${file.path}".`);
      continue;
    }

    if (seen.has(file.path)) {
      errors.push(`Duplicate file path: "${file.path}".`);
    }
    seen.add(file.path);

    const content = file.content ?? '';
    if (content.includes('\0')) {
      errors.push(`Binary or null-byte content is not permitted in source file "${file.path}".`);
      continue;
    }
    if (
      content.startsWith('\x7fELF') ||
      content.startsWith('MZ\x90') ||
      content.startsWith('PK\x03\x04')
    ) {
      errors.push(`Binary executable or archive payload detected in "${file.path}".`);
      continue;
    }

    const byteLength = new TextEncoder().encode(content).length;
    if (byteLength > maxFileSizeBytes) {
      errors.push(`File "${file.path}" exceeds maximum allowed size (${maxFileSizeBytes} bytes).`);
    }

    // Block Gradle buildSrc/ which executes arbitrary code during build configuration
    if (file.path === 'buildSrc' || file.path.startsWith('buildSrc/') || file.path.includes('/buildSrc/')) {
      errors.push(`Security policy violation: Gradle buildSrc directory is not permitted (${file.path}).`);
    }

    // Block Gradle init scripts, wrapper configs/binaries, and Maven .mvn extensions
    const lowerPath = file.path.toLowerCase();
    const baseName = lowerPath.split('/').pop() || '';
    if (
      baseName === 'init.gradle' ||
      baseName === 'init.gradle.kts' ||
      baseName === 'gradlew' ||
      baseName === 'gradlew.bat' ||
      baseName === 'gradle-wrapper.jar' ||
      baseName === 'gradle-wrapper.properties' ||
      lowerPath.startsWith('.mvn/') ||
      lowerPath.includes('/.mvn/')
    ) {
      errors.push(`Security policy violation: Build wrapper or extension file is not permitted (${file.path}).`);
    }

    // Check pom.xml for forbidden plugins (strip XML comments first to prevent obfuscation)
    if (file.path === 'pom.xml' || file.path.endsWith('/pom.xml')) {
      const stripped = (file.content ?? '').replace(/<!--[\s\S]*?-->/g, '').toLowerCase();
      for (const plugin of FORBIDDEN_MAVEN_PLUGINS) {
        if (stripped.includes(plugin)) {
          errors.push(`Forbidden Maven plugin detected in ${file.path}: ${plugin}`);
        }
      }
    }

    // Check Gradle build scripts for arbitrary process execution
    if (
      file.path === 'build.gradle' ||
      file.path === 'build.gradle.kts' ||
      file.path.endsWith('/build.gradle') ||
      file.path.endsWith('/build.gradle.kts')
    ) {
      for (const rule of FORBIDDEN_GRADLE_PATTERNS) {
        if (rule.pattern.test(file.content ?? '')) {
          errors.push(`Security policy violation in ${file.path}: ${rule.reason}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function inferLanguageFromPath(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'java':
      return 'java';
    case 'xml':
      return 'xml';
    case 'json':
      return 'json';
    case 'md':
      return 'markdown';
    case 'properties':
      return 'ini';
    case 'gradle':
      return 'groovy';
    case 'kts':
      return 'kotlin';
    case 'yml':
    case 'yaml':
      return 'yaml';
    default:
      return 'plaintext';
  }
}
