import type { DocPageData, StandaloneDocSlug } from "../types/docs.type";

export const STANDALONE_DOC_PAGES: Record<StandaloneDocSlug, DocPageData> = {
  "meet-swiftpy": {
    id: "meet-swiftpy",
    slug: "meet-swiftpy",
    groupSlug: "",
    groupName: "Documentation",
    title: "Meet SwiftPY",
    heroBadge: "Getting Started",
    heroTitle: "Meet SwiftPY",
    heroDescription: "Meet the Python framework for building modern APIs and applications.",
    introHeading: "What is SwiftPY?",
    introBody: "SwiftPY is a Python framework for building APIs and applications with async routing, request validation, and tools for organizing your project.",
    codeSnippet: { language: "python", code: "" },
    featuresHeading: "Explore SwiftPY",
    features: [
      { icon: "zap", title: "Async routing", description: "Define HTTP endpoints using async Python." },
      { icon: "shield", title: "Validation", description: "Validate application inputs using Python types." },
      { icon: "puzzle", title: "Database tools", description: "Work with models, queries, and migrations." },
      { icon: "rocket", title: "AI tools", description: "Explore framework tools for AI-powered applications." },
    ],
    sections: [
      {
        id: "building-applications",
        title: "Building applications",
        description: "Organize endpoints with routers and keep application behavior in focused components. Explore the guides in the sidebar for details on each part of the framework.",
      },
      {
        id: "next-steps",
        title: "Next steps",
        description: "Continue to Quick Start to create a small application, then explore the documentation for the features you need.",
      },
    ],
    toc: [
      { id: "introduction", label: "What is SwiftPY?" },
      { id: "building-applications", label: "Building applications" },
      { id: "next-steps", label: "Next steps" },
    ],
  },
  "quick-start": {
    id: "quick-start",
    slug: "quick-start",
    groupSlug: "",
    groupName: "Documentation",
    title: "Quick Start",
    heroBadge: "Getting Started",
    heroTitle: "Quick Start",
    heroDescription: "Create and run a small SwiftPY application.",
    introHeading: "Create a virtual environment",
    introBody: "With Python 3.12 or newer installed, create a directory for your project and run this command inside it.",
    codeSnippet: {
      language: "bash",
      label: "Terminal",
      code: "python -m venv .venv",
    },
    features: [],
    sections: [
      {
        id: "activate-the-environment",
        title: "Activate the environment",
        description: "Use the command for your shell to activate the virtual environment.",
        children: [
          {
            id: "activate-windows",
            title: "Windows PowerShell",
            description: "Activate the environment in PowerShell.",
            code: { language: "powershell", label: "PowerShell", code: ".\\.venv\\Scripts\\Activate.ps1" },
          },
          {
            id: "activate-unix",
            title: "macOS and Linux",
            description: "Activate the environment in a shell.",
            code: { language: "bash", label: "Terminal", code: "source .venv/bin/activate" },
          },
        ],
      },
      {
        id: "install-swiftpy",
        title: "Install SwiftPY",
        description: "Install SwiftPY and an ASGI server in the activated environment.",
        code: {
          language: "bash",
          label: "Terminal",
          code: "python -m pip install swiftpy-framework uvicorn",
        },
      },
      {
        id: "create-an-application",
        title: "Create an application",
        description: "Create a file named main.py with an application and a route that returns a JSON response.",
        code: {
          language: "python",
          label: "main.py",
          code: `from swiftpy import Application, Request, Response, json_response

app = Application()

@app.get("/")
async def home(request: Request) -> Response:
    return json_response({"message": "Hello from SwiftPY"})`,
        },
      },
      {
        id: "run-the-server",
        title: "Run the server",
        description: "Run the ASGI application with Uvicorn, then open http://127.0.0.1:8000/ in your browser.",
        code: {
          language: "bash",
          label: "Terminal",
          code: "python -m uvicorn main:app --reload",
        },
      },
      {
        id: "next-steps",
        title: "Next steps",
        description: "Explore the guides in the sidebar to learn more about routing, configuration, and the rest of SwiftPY.",
      },
    ],
    toc: [
      { id: "introduction", label: "Create a virtual environment" },
      {
        id: "activate-the-environment",
        label: "Activate the environment",
        children: [
          { id: "activate-windows", label: "Windows PowerShell" },
          { id: "activate-unix", label: "macOS and Linux" },
        ],
      },
      { id: "install-swiftpy", label: "Install SwiftPY" },
      { id: "create-an-application", label: "Create an application" },
      { id: "run-the-server", label: "Run the server" },
      { id: "next-steps", label: "Next steps" },
    ],
  },
};
