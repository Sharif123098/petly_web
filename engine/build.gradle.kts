import org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsEnvSpec
import org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsPlugin

plugins {
    // The same version as in the app, because it compiles the app's own files.
    kotlin("multiplatform") version "2.3.21"
}

val mobile = layout.projectDirectory.dir(providers.gradleProperty("avatarDir").get() + "/app/src/main/java")

// How pets think and move is written once, in the mobile app. This takes a copy of it for every build, just
// as the desktop app does, so change it there and never here.
val sharedPets by tasks.registering(Sync::class) {
    from(mobile) { include("com/example/avatar/pet/**", "com/example/avatar/pose/**") }
    into(layout.buildDirectory.dir("shared_pets"))
}

kotlin {
    js {
        browser()
        useEsModules()
        binaries.library()
        generateTypeScriptDefinitions()
        compilerOptions {
            target = "es2015"
            freeCompilerArgs.add("-Xes-long-as-bigint")
        }
    }
    sourceSets.jsMain {
        kotlin.srcDir(sharedPets)
        dependencies {
            implementation("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.11.0")
        }
    }
}

// Uses the Node that is already installed instead of fetching another one.
plugins.withType<NodeJsPlugin> { the<NodeJsEnvSpec>().download = false }

// Puts the finished engine where the website imports it from.
tasks.register<Sync>("exportEngine") {
    from(tasks.named("jsBrowserProductionLibraryDistribution"))
    include("**/*.mjs", "**/*.d.mts")
    into(layout.projectDirectory.dir("../src/engine"))
}
