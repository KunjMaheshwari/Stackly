# Project Template Engine

DevSpace IDE uses a centralized, extensible **Project Template Registry** located in `shared/src/templates/registry.ts`. React components never hardcode project files or folder trees—every workspace queries the registry and invokes `generateProjectFromTemplate(templateId, projectName, id)`.

## Registered Templates

| Template ID | Workspace | Build Tool | Default Name | Key Dependencies |
| --- | --- | --- | --- | --- |
| `dsa-java` | `dsa` | `javac` | `DSAProject` | OpenJDK 21 Standard Library |
| `selenium-maven` | `ui-testing` | `maven` | `SeleniumFramework` | Selenium Java 4.27.0, TestNG 7.10.2, WebDriverManager 5.9.2 |
| `playwright-maven` | `ui-testing` | `maven` | `PlaywrightFramework` | Playwright Java 1.49.0, TestNG 7.10.2 |
| `restassured-maven` | `api-testing` | `maven` | `APIAutomationFramework` | REST Assured 5.5.0, TestNG 7.10.2, Jackson 2.18.2, JSON Schema Validator 5.5.0 |
| `restassured-gradle` | `api-testing` | `gradle` | `APIAutomationGradle` | REST Assured 5.5.0, TestNG 7.10.2, Jackson 2.18.2, JSON Schema Validator 5.5.0 |

## Generated Structures

### 1. DSA (`dsa-java`)
- `src/Main.java`

### 2. Selenium + Java (`selenium-maven`)
- `pom.xml`, `testng.xml`, `README.md`
- `src/main/java/base/BaseTest.java` (ThreadLocal WebDriver setup/teardown)
- `src/main/java/drivers/DriverFactory.java` (Extensible Chrome/Firefox factory)
- `src/main/java/pages/LoginPage.java` (Page Object Model with explicit waits)
- `src/main/java/utilities/ConfigReader.java`
- `src/test/java/tests/LoginTest.java`
- `src/test/resources/config.properties`

### 3. Playwright + Java (`playwright-maven`)
- `pom.xml`, `testng.xml`, `README.md`
- `src/main/java/base/BaseTest.java` (Playwright, Browser, BrowserContext, Page lifecycle with guaranteed cleanup)
- `src/main/java/pages/LoginPage.java`
- `src/main/java/utilities/ConfigReader.java`
- `src/test/java/tests/LoginTest.java`
- `src/test/resources/config.properties`

### 4. REST Assured (`restassured-maven` & `restassured-gradle`)
- `pom.xml` (or `build.gradle` + `settings.gradle`), `testng.xml`, `README.md`
- `src/main/java/base/BaseTest.java` (`RequestSpecification` & `ResponseSpecification`)
- `src/main/java/endpoints/UserEndpoints.java` (Reusable GET/POST/PUT/PATCH/DELETE methods)
- `src/main/java/utilities/ConfigReader.java`
- `src/main/java/constants/APIConstants.java`
- `src/test/java/tests/UserAPITest.java` (Status, headers, JSONPath, TestNG assertions)
- `src/test/resources/config.properties`

## DSA Starter Code Templates

13 editable starter templates are registered in `shared/src/dsaTemplates/index.ts`:
Arrays, Strings, Linked Lists, Binary Trees, Graphs, Binary Search, Dynamic Programming, Backtracking, Sliding Window, Two Pointers, Stack, Queue, and Heap.
