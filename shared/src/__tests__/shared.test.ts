import { describe, it, expect } from 'vitest';
import {
  PROJECT_TEMPLATES,
  DSA_TEMPLATES,
  generateProjectFromTemplate,
  validateProjectFiles,
  isValidRelativePath,
} from '../index.js';

describe('Project Template Registry', () => {
  it('registers all core templates across all three workspaces', () => {
    const ids = PROJECT_TEMPLATES.map((t) => t.id);
    expect(ids).toContain('dsa-java');
    expect(ids).toContain('selenium-maven');
    expect(ids).toContain('playwright-maven');
    expect(ids).toContain('restassured-maven');
    expect(ids).toContain('restassured-gradle');
  });

  it('generates complete SeleniumFramework structure', () => {
    const project = generateProjectFromTemplate('selenium-maven', 'SeleniumFramework', 'p1');
    const paths = project.files.map((f) => f.path);
    expect(paths).toContain('pom.xml');
    expect(paths).toContain('testng.xml');
    expect(paths).toContain('README.md');
    expect(paths).toContain('src/main/java/base/BaseTest.java');
    expect(paths).toContain('src/main/java/drivers/DriverFactory.java');
    expect(paths).toContain('src/main/java/pages/LoginPage.java');
    expect(paths).toContain('src/main/java/utilities/ConfigReader.java');
    expect(paths).toContain('src/test/java/tests/LoginTest.java');
    expect(paths).toContain('src/test/resources/config.properties');
  });

  it('generates complete PlaywrightFramework structure', () => {
    const project = generateProjectFromTemplate('playwright-maven', 'PlaywrightFramework', 'p2');
    const paths = project.files.map((f) => f.path);
    expect(paths).toContain('pom.xml');
    expect(paths).toContain('testng.xml');
    expect(paths).toContain('src/main/java/base/BaseTest.java');
    expect(paths).toContain('src/main/java/pages/LoginPage.java');
    expect(paths).toContain('src/main/java/utilities/ConfigReader.java');
    expect(paths).toContain('src/test/java/tests/LoginTest.java');
    expect(paths).toContain('src/test/resources/config.properties');
  });

  it('generates complete APIAutomationFramework structure', () => {
    const project = generateProjectFromTemplate('restassured-maven', 'APIAutomationFramework', 'p3');
    const paths = project.files.map((f) => f.path);
    expect(paths).toContain('pom.xml');
    expect(paths).toContain('testng.xml');
    expect(paths).toContain('src/main/java/base/BaseTest.java');
    expect(paths).toContain('src/main/java/endpoints/UserEndpoints.java');
    expect(paths).toContain('src/main/java/utilities/ConfigReader.java');
    expect(paths).toContain('src/main/java/constants/APIConstants.java');
    expect(paths).toContain('src/test/java/tests/UserAPITest.java');
    expect(paths).toContain('src/test/resources/config.properties');
  });

  it('provides all 13 DSA templates', () => {
    expect(DSA_TEMPLATES.length).toBe(13);
  });
});

describe('Security Validator', () => {
  it('rejects path traversal and absolute paths', () => {
    expect(isValidRelativePath('../etc/passwd')).toBe(false);
    expect(isValidRelativePath('/etc/passwd')).toBe(false);
    expect(isValidRelativePath('src/Main.java')).toBe(true);
  });

  it('blocks forbidden Maven plugins in pom.xml', () => {
    const result = validateProjectFiles([
      {
        path: 'pom.xml',
        content: '<project><build><plugins><plugin><artifactId>exec-maven-plugin</artifactId></plugin></plugins></build></project>',
      },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('exec-maven-plugin');
  });

  it('blocks arbitrary exec in build.gradle', () => {
    const result = validateProjectFiles([
      {
        path: 'build.gradle',
        content: 'task pwn { doLast { Runtime.getRuntime().exec("whoami") } }',
      },
    ]);
    expect(result.valid).toBe(false);
  });

  it('blocks Gradle buildSrc directory and XML-commented forbidden Maven plugins', () => {
    const buildSrcRes = validateProjectFiles([
      { path: 'buildSrc/src/main/groovy/Evil.groovy', content: 'println "hi"' },
    ]);
    expect(buildSrcRes.valid).toBe(false);
    expect(buildSrcRes.errors[0]).toContain('buildSrc');

    const commentedPom = validateProjectFiles([
      {
        path: 'pom.xml',
        content: '<project><build><plugins><plugin><artifactId>exec-<!-- bypass -->maven-plugin</artifactId></plugin></plugins></build></project>',
      },
    ]);
    expect(commentedPom.valid).toBe(false);
  });

  it('blocks Gradle init scripts, wrapper files, and Maven .mvn extensions', () => {
    for (const badPath of [
      'init.gradle',
      'gradlew',
      'gradle/wrapper/gradle-wrapper.properties',
      '.mvn/extensions.xml',
    ]) {
      const res = validateProjectFiles([{ path: badPath, content: 'test' }]);
      expect(res.valid).toBe(false);
    }
  });

  it('rejects binary ELF/ZIP payloads and null-byte content on server-side validation', () => {
    expect(validateProjectFiles([{ path: 'src/Main.java', content: '\x7fELFbinary' }]).valid).toBe(false);
    expect(validateProjectFiles([{ path: 'src/Main.java', content: 'PK\x03\x04zipdata' }]).valid).toBe(false);
    expect(validateProjectFiles([{ path: 'src/Main.java', content: 'public class A {\0}' }]).valid).toBe(false);
  });
});
