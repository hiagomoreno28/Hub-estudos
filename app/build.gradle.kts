plugins { id("com.android.application") }

android {
    namespace = "io.github.hiagomoreno28.estudos"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.hiagomoreno28.estudos"
        minSdk = 29
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.3." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
        // arm64: o tablet; x86_64: o emulador dos testes
        ndk { abiFilters += listOf("arm64-v8a", "x86_64") }
    }
    // O release sai sem assinatura: a chave não fica neste repositório.
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // Modelo de leitura dentro do APK, para ler o print sem internet
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
