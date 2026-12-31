import { ProjectTemplate } from '../types/index.js';

export const dsaJavaTemplate: ProjectTemplate = {
  id: 'dsa-java',
  name: 'Java 21 DSA Project',
  defaultProjectName: 'DSAProject',
  description: 'Clean Java 21 workspace with Main.java ready for algorithmic problem solving and interactive stdin.',
  workspace: 'dsa',
  language: 'java',
  javaVersion: '21',
  buildTool: 'javac',
  dependencies: [],
  defaultActiveFile: 'src/Main.java',
  generateFiles: () => {
    const now = Date.now();
    return [
      {
        path: 'src/Main.java',
        language: 'java',
        updatedAt: now,
        content: `public class Main {
    public static void main(String[] args) {
        // Write your solution here
        System.out.println("Hello from DevSpace IDE!");
    }
}
`,
      },
    ];
  },
};
