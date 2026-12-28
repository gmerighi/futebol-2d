# Futebol no Android

App que abre https://futebol.glamos.online/jogar/ em tela cheia, pelo Chrome do aparelho (TWA). O jogo não vai dentro dele: publicou o site, o app já abre a versão nova.

    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
    sh ./gradlew :app:assembleRelease

A versão fica em `app/build.gradle.kts`. A chave que assina fica fora do repositório. Para a barra de endereço sumir, `landing/.well-known/assetlinks.json` precisa estar no ar.
