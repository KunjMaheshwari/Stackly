import { ProjectTemplate } from '../types/index.js';

function createRestAssuredSourceFiles(now: number) {
  return [
    {
      path: 'src/main/java/constants/APIConstants.java',
      language: 'java',
      updatedAt: now,
      content: `package constants;

public final class APIConstants {
    private APIConstants() {}

    public static final String USERS_ENDPOINT = "/users";
    public static final String USER_BY_ID_ENDPOINT = "/users/{id}";
    public static final String CONTENT_TYPE_JSON = "application/json";
}
`,
    },
    {
      path: 'src/main/java/utilities/ConfigReader.java',
      language: 'java',
      updatedAt: now,
      content: `package utilities;

import java.io.IOException;
import java.io.InputStream;
import java.util.Properties;

public final class ConfigReader {
    private static final Properties properties = new Properties();

    static {
        try (InputStream is = ConfigReader.class.getClassLoader().getResourceAsStream("config.properties")) {
            if (is != null) {
                properties.load(is);
            }
        } catch (IOException e) {
            throw new RuntimeException("Failed to load config.properties", e);
        }
    }

    private ConfigReader() {}

    public static String getProperty(String key, String defaultValue) {
        String envOverride = System.getProperty(key);
        if (envOverride != null && !envOverride.isBlank()) {
            return envOverride;
        }
        return properties.getProperty(key, defaultValue);
    }
}
`,
    },
    {
      path: 'src/main/java/base/BaseTest.java',
      language: 'java',
      updatedAt: now,
      content: `package base;

import io.restassured.RestAssured;
import io.restassured.builder.RequestSpecBuilder;
import io.restassured.builder.ResponseSpecBuilder;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import io.restassured.specification.ResponseSpecification;
import org.testng.annotations.BeforeClass;
import utilities.ConfigReader;

import static org.hamcrest.Matchers.lessThan;

public class BaseTest {
    protected RequestSpecification requestSpec;
    protected ResponseSpecification jsonResponseSpec;

    @BeforeClass(alwaysRun = true)
    public void setupApiSpecs() {
        String baseUri = ConfigReader.getProperty("base.url", "https://jsonplaceholder.typicode.com");
        RestAssured.baseURI = baseUri;

        requestSpec = new RequestSpecBuilder()
                .setBaseUri(baseUri)
                .setContentType(ContentType.JSON)
                .setAccept(ContentType.JSON)
                .build();

        jsonResponseSpec = new ResponseSpecBuilder()
                .expectContentType(ContentType.JSON)
                .expectResponseTime(lessThan(10000L))
                .build();
    }
}
`,
    },
    {
      path: 'src/main/java/endpoints/UserEndpoints.java',
      language: 'java',
      updatedAt: now,
      content: `package endpoints;

import constants.APIConstants;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;

import java.util.Map;

import static io.restassured.RestAssured.given;

public class UserEndpoints {
    private final RequestSpecification spec;

    public UserEndpoints(RequestSpecification spec) {
        this.spec = spec;
    }

    public Response getAllUsers() {
        return given()
                .spec(spec)
                .when()
                .get(APIConstants.USERS_ENDPOINT);
    }

    public Response getUserById(int id) {
        return given()
                .spec(spec)
                .pathParam("id", id)
                .when()
                .get(APIConstants.USER_BY_ID_ENDPOINT);
    }

    public Response createUser(Map<String, Object> payload) {
        return given()
                .spec(spec)
                .body(payload)
                .when()
                .post(APIConstants.USERS_ENDPOINT);
    }

    public Response updateUser(int id, Map<String, Object> payload) {
        return given()
                .spec(spec)
                .pathParam("id", id)
                .body(payload)
                .when()
                .put(APIConstants.USER_BY_ID_ENDPOINT);
    }

    public Response patchUser(int id, Map<String, Object> payload) {
        return given()
                .spec(spec)
                .pathParam("id", id)
                .body(payload)
                .when()
                .patch(APIConstants.USER_BY_ID_ENDPOINT);
    }

    public Response deleteUser(int id) {
        return given()
                .spec(spec)
                .pathParam("id", id)
                .when()
                .delete(APIConstants.USER_BY_ID_ENDPOINT);
    }
}
`,
    },
    {
      path: 'src/test/java/tests/UserAPITest.java',
      language: 'java',
      updatedAt: now,
      content: `package tests;

import base.BaseTest;
import endpoints.UserEndpoints;
import io.restassured.path.json.JsonPath;
import io.restassured.response.Response;
import org.testng.Assert;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;

import java.util.Map;

public class UserAPITest extends BaseTest {
    private UserEndpoints userEndpoints;

    @BeforeClass(alwaysRun = true)
    public void initEndpoints() {
        userEndpoints = new UserEndpoints(requestSpec);
    }

    @Test(priority = 1, description = "GET /users returns list of users")
    public void testGetAllUsers() {
        Response response = userEndpoints.getAllUsers();
        response.then().spec(jsonResponseSpec).statusCode(200);

        Assert.assertTrue(response.getHeader("Content-Type").contains("application/json"));
        JsonPath json = response.jsonPath();
        Assert.assertTrue(json.getList("$").size() > 0, "Expected non-empty user list");
    }

    @Test(priority = 2, description = "GET /users/1 validates JSONPath fields")
    public void testGetUserById() {
        Response response = userEndpoints.getUserById(1);
        response.then().spec(jsonResponseSpec).statusCode(200);

        JsonPath json = response.jsonPath();
        Assert.assertEquals(json.getInt("id"), 1);
        Assert.assertNotNull(json.getString("email"));
    }

    @Test(priority = 3, description = "POST /users creates a resource")
    public void testCreateUser() {
        Map<String, Object> payload = Map.of(
                "name", "Ada Lovelace",
                "username", "adalovelace",
                "email", "ada@example.com"
        );

        Response response = userEndpoints.createUser(payload);
        response.then().statusCode(201);
        Assert.assertEquals(response.jsonPath().getString("name"), "Ada Lovelace");
    }

    @Test(priority = 4, description = "PUT /users/1 replaces a resource")
    public void testUpdateUser() {
        Map<String, Object> payload = Map.of(
                "id", 1,
                "name", "Grace Hopper",
                "username", "ghopper",
                "email", "grace@example.com"
        );

        Response response = userEndpoints.updateUser(1, payload);
        response.then().statusCode(200);
        Assert.assertEquals(response.jsonPath().getString("name"), "Grace Hopper");
    }

    @Test(priority = 5, description = "PATCH /users/1 partially updates a resource")
    public void testPatchUser() {
        Map<String, Object> payload = Map.of("name", "Alan Turing");
        Response response = userEndpoints.patchUser(1, payload);
        response.then().statusCode(200);
        Assert.assertEquals(response.jsonPath().getString("name"), "Alan Turing");
    }

    @Test(priority = 6, description = "DELETE /users/1 deletes a resource")
    public void testDeleteUser() {
        Response response = userEndpoints.deleteUser(1);
        int status = response.getStatusCode();
        Assert.assertTrue(status == 200 || status == 204, "Expected 200 or 204, got " + status);
    }
}
`,
    },
    {
      path: 'src/test/resources/config.properties',
      language: 'ini',
      updatedAt: now,
      content: `base.url=https://jsonplaceholder.typicode.com
`,
    },
  ];
}

export const restAssuredMavenTemplate: ProjectTemplate = {
  id: 'restassured-maven',
  name: 'REST Assured + Maven',
  defaultProjectName: 'APIAutomationFramework',
  description: 'Complete REST Assured + TestNG + Jackson + JSON Schema Validator API automation framework using Maven.',
  workspace: 'api-testing',
  language: 'java',
  javaVersion: '21',
  buildTool: 'maven',
  defaultActiveFile: 'src/test/java/tests/UserAPITest.java',
  dependencies: [
    { groupId: 'io.rest-assured', artifactId: 'rest-assured', version: '5.5.0' },
    { groupId: 'org.testng', artifactId: 'testng', version: '7.10.2' },
    { groupId: 'com.fasterxml.jackson.core', artifactId: 'jackson-databind', version: '2.18.2' },
    { groupId: 'io.rest-assured', artifactId: 'json-schema-validator', version: '5.5.0' },
  ],
  generateFiles: (projectName: string) => {
    const now = Date.now();
    const artifactId = projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'api-automation-framework';
    return [
      {
        path: 'pom.xml',
        language: 'xml',
        updatedAt: now,
        content: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <groupId>com.devspace.api</groupId>
    <artifactId>${artifactId}</artifactId>
    <version>1.0.0</version>

    <properties>
        <maven.compiler.source>21</maven.compiler.source>
        <maven.compiler.target>21</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
        <restassured.version>5.5.0</restassured.version>
        <testng.version>7.10.2</testng.version>
        <jackson.version>2.18.2</jackson.version>
    </properties>

    <dependencies>
        <dependency>
            <groupId>io.rest-assured</groupId>
            <artifactId>rest-assured</artifactId>
            <version>\${restassured.version}</version>
        </dependency>
        <dependency>
            <groupId>org.testng</groupId>
            <artifactId>testng</artifactId>
            <version>\${testng.version}</version>
        </dependency>
        <dependency>
            <groupId>com.fasterxml.jackson.core</groupId>
            <artifactId>jackson-databind</artifactId>
            <version>\${jackson.version}</version>
        </dependency>
        <dependency>
            <groupId>io.rest-assured</groupId>
            <artifactId>json-schema-validator</artifactId>
            <version>\${restassured.version}</version>
        </dependency>
    </dependencies>

    <build>
        <plugins>
            <plugin>
                <groupId>org.apache.maven.plugins</groupId>
                <artifactId>maven-compiler-plugin</artifactId>
                <version>3.13.0</version>
                <configuration>
                    <source>21</source>
                    <target>21</target>
                </configuration>
            </plugin>
            <plugin>
                <groupId>org.apache.maven.plugins</groupId>
                <artifactId>maven-surefire-plugin</artifactId>
                <version>3.5.2</version>
                <configuration>
                    <suiteXmlFiles>
                        <suiteXmlFile>testng.xml</suiteXmlFile>
                    </suiteXmlFiles>
                </configuration>
            </plugin>
        </plugins>
    </build>
</project>
`,
      },
      {
        path: 'testng.xml',
        language: 'xml',
        updatedAt: now,
        content: `<!DOCTYPE suite SYSTEM "https://testng.org/testng-1.0.dtd">
<suite name="${projectName} Suite" verbose="1">
    <test name="User API Tests">
        <classes>
            <class name="tests.UserAPITest"/>
        </classes>
    </test>
</suite>
`,
      },
      {
        path: 'README.md',
        language: 'markdown',
        updatedAt: now,
        content: `# ${projectName}

REST Assured + Java 21 + TestNG API automation framework generated by **DevSpace IDE**.

## Coverage

- Reusable \`RequestSpecification\` and \`ResponseSpecification\`
- Full CRUD examples: \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\`
- Status code, header, response time, and JSONPath assertions
- Configurable \`base.url\` in \`src/test/resources/config.properties\`

## Commands

\`\`\`bash
mvn clean compile
mvn test
\`\`\`
`,
      },
      ...createRestAssuredSourceFiles(now),
    ];
  },
};

export const restAssuredGradleTemplate: ProjectTemplate = {
  id: 'restassured-gradle',
  name: 'REST Assured + Gradle',
  defaultProjectName: 'APIAutomationGradle',
  description: 'REST Assured + TestNG + Jackson API automation framework configured with Gradle (build.gradle).',
  workspace: 'api-testing',
  language: 'java',
  javaVersion: '21',
  buildTool: 'gradle',
  defaultActiveFile: 'src/test/java/tests/UserAPITest.java',
  dependencies: [
    { groupId: 'io.rest-assured', artifactId: 'rest-assured', version: '5.5.0' },
    { groupId: 'org.testng', artifactId: 'testng', version: '7.10.2' },
    { groupId: 'com.fasterxml.jackson.core', artifactId: 'jackson-databind', version: '2.18.2' },
    { groupId: 'io.rest-assured', artifactId: 'json-schema-validator', version: '5.5.0' },
  ],
  generateFiles: (projectName: string) => {
    const now = Date.now();
    return [
      {
        path: 'build.gradle',
        language: 'groovy',
        updatedAt: now,
        content: `plugins {
    id 'java'
}

group = 'com.devspace.api'
version = '1.0.0'

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(21)
    }
}

repositories {
    mavenCentral()
}

dependencies {
    implementation 'io.rest-assured:rest-assured:5.5.0'
    implementation 'org.testng:testng:7.10.2'
    implementation 'com.fasterxml.jackson.core:jackson-databind:2.18.2'
    implementation 'io.rest-assured:json-schema-validator:5.5.0'
}

test {
    useTestNG {
        suites 'testng.xml'
    }
}
`,
      },
      {
        path: 'settings.gradle',
        language: 'groovy',
        updatedAt: now,
        content: `rootProject.name = '${projectName}'\n`,
      },
      {
        path: 'testng.xml',
        language: 'xml',
        updatedAt: now,
        content: `<!DOCTYPE suite SYSTEM "https://testng.org/testng-1.0.dtd">
<suite name="${projectName} Suite" verbose="1">
    <test name="User API Tests">
        <classes>
            <class name="tests.UserAPITest"/>
        </classes>
    </test>
</suite>
`,
      },
      {
        path: 'README.md',
        language: 'markdown',
        updatedAt: now,
        content: `# ${projectName}

REST Assured + Java 21 + TestNG + Gradle API automation framework generated by **DevSpace IDE**.

## Commands

\`\`\`bash
gradle build
gradle test
\`\`\`
`,
      },
      ...createRestAssuredSourceFiles(now),
    ];
  },
};
