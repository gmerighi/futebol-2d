import java.util.Properties

plugins { id("com.android.application") }

// Versão do app. O jogo não vai dentro dele: só muda quando o próprio app mudar.
val versao = listOf(1, 0, 0)

// A chave que assina e a senha dela ficam fora do repositório.
val chave = Properties().apply {
    File(System.getProperty("user.home"), ".android-keys/futebol.properties").takeIf { it.isFile }?.inputStream()?.use { load(it) }
}

android {
    namespace = "online.glamos.futebol"
    compileSdk = 37
    defaultConfig {
        applicationId = "online.glamos.futebol" // não muda depois da primeira publicação na loja
        minSdk = 26
        targetSdk = 36
        versionCode = versao[0] * 10000 + versao[1] * 100 + versao[2]
        versionName = versao.joinToString(".")
    }
    signingConfigs {
        create("release") {
            chave.getProperty("arquivo")?.let { storeFile = File(System.getProperty("user.home"), ".android-keys/$it") }
            storePassword = chave.getProperty("senha")
            keyAlias = chave.getProperty("nome")
            keyPassword = chave.getProperty("senha")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.getByName("release")
        }
    }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0") }
