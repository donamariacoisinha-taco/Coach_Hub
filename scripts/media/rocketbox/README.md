# Pipeline local de demonstrações 3D — Kyron

Este é o procedimento para reproduzir as seis novas demonstrações do Híbrido 15 e Funcional 15 sem API de vídeo nem créditos. São **animações 3D originais**, não filmagens de pessoas e não vídeos gerados por IA. O modelo humano é um ativo de terceiros sob MIT; a mochila, parede, movimentos, enquadramento e materiais adicionais são do Kyron. A reprodução pode variar levemente em ruído, cores e bitstream entre versões do Blender, FFmpeg e hardware.

## Dependências e licença

- Blender 4.3.2 com importador FBX e Cycles CPU (versão utilizada na produção).
- Python 3.11+ para os scripts de mídia, FFmpeg/ffprobe 7.1.6 com libx264 e libwebp. A renderização usa somente o Python embarcado no Blender e `mathutils`.
- Modelo Microsoft Rocketbox **Sports_Male_04**, commit fixo `0943055db6ec570bcef9f2c8b41c9e5467c808f9`: [modelo e texturas](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04), [licença MIT](https://github.com/microsoft/Microsoft-Rocketbox/blob/0943055db6ec570bcef9f2c8b41c9e5467c808f9/LICENSE.md). Cópia da licença: `public/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt`. Preserve crédito "Kyron / Microsoft Rocketbox" e link MIT junto à demonstração. Não inclua os FBX/texturas de terceiros no repositório do app.

Preparação em computador local, a partir da raiz do Coach_Hub:

```bash
git clone --filter=blob:none --no-checkout https://github.com/microsoft/Microsoft-Rocketbox.git /tmp/rocketbox
git -C /tmp/rocketbox checkout 0943055db6ec570bcef9f2c8b41c9e5467c808f9 -- \
  Assets/Avatars/Professions/Sports_Male_04/Export/Sports_Male_04.fbx \
  Assets/Avatars/Professions/Sports_Male_04/Textures LICENSE.md
export KYRON_ROCKETBOX_ASSET_DIR=/tmp/rocketbox/Assets/Avatars/Professions/Sports_Male_04
```

## Renderização

Escolha uma pasta nova e vazia por render. Nunca reescreva as mídias originais aprovadas sem passar por uma nova revisão. Os scripts têm controles articulares próprios e cenas explícitas; não são modelos de treinamento. Todos geram PNGs numerados e `measurements.json` com medições por quadro.

| Script | ID de mídia | Quadros / duração | Dimensões |
|---|---|---:|---|
| `cross_crunch.py` | cross-crunch | 96 / 4s | 960×720 |
| `hip_hinge.py` | hip-hinge | 144 / 6s | 960×720 |
| `gentle_cross_crunch.py` | gentle-cross-crunch | 120 / 5s | 960×720 |
| `short_hinge.py` | short-hinge | 96 / 4s | 960×720 |
| `wall_pike.py` | wall-pike | 96 / 4s | 960×720 |
| `backpack_row.py` | remada-mochila | 96 / 4s | 960×540 |

Todas a 24 fps; a fase matemática percorre um ciclo completo, sem quadro de pausa entre as repetições. Exemplo (render de CPU pode demorar vários minutos):

```bash
export KYRON_RENDER_DIR=/tmp/kyron-cross-render-01
blender -b -t 6 --python-exit-code 1 -P scripts/media/rocketbox/cross_crunch.py
python scripts/media/rocketbox/encode.py cross-crunch "$KYRON_RENDER_DIR" /tmp/kyron-cross-exports-01
```

Para checar somente modelo, texturas, script e câmera sem esperar a animação inteira:

```bash
KYRON_RENDER_RESOLUTION=25 KYRON_RENDER_FRAME_LIMIT=1 \
KYRON_RENDER_DIR=/tmp/kyron-cross-smoke-01 blender -b -t 2 --python-exit-code 1 -P scripts/media/rocketbox/cross_crunch.py
```

O resultado de smoke **não** serve para publicação; `encode.py` rejeita quantidade de quadros e dimensões incorretas. Execução normal não precisa destas variáveis. A pasta de saída deve estar vazia; os scripts recusam sobrescrever. 

Para checar a continuidade técnica, execute `python scripts/media/rocketbox/qa_media.py VIDEO.mp4`. O delta de pixels ajuda a identificar uma emenda abrupta, mas não aprova técnica corporal. Movimentos sutis podem ter delta relativo maior mesmo quando o delta absoluto é pequeno (ruído de render): compare primeiro/último quadro e confirme visualmente; não ignore o aviso.

O encoder gera vídeo H.264, pixel format yuv420p, faststart, 24 fps, sem áudio, WebP e folha de contato de 16 quadros. O arquivo de prova é o completo, não um GIF. Revise também a reprodução contínua em navegador.

## Remada com narração original

Após renderizar `backpack_row.py` e codificar `remada-mochila`, gere as quatro durações autorizadas a partir dos arquivos originais versionados em `public/hybrid15-media`:

```bash
python scripts/media/rocketbox/remux_backpack.py \
 /tmp/kyron-backpack-exports-01/remada-mochila-rocketbox-v1-loop.mp4 \
 public/hybrid15-media /tmp/kyron-backpack-remux-01
```

O vídeo visual repete 6/7/8/10 ciclos completos para 25/30/35/40s, respectivamente, com retiming moderado. A narração AAC original é **copiada** do arquivo correspondente (sem recodificação), com escala de tempo de 44100. O script verifica hash do fluxo de áudio, codec, offsets, durações de áudio, vídeo e contêiner com `ffprobe`. Se houver qualquer diferença, rejeite a exportação. Nunca substitua os originais; use um novo nome, mantenha referência estática narrada e camada de áudio de segurança. Nenhuma trilha nova é adicionada.

## QA técnico e de movimento

Execute as duas verificações da geometria, sem renderizar:

```bash
KYRON_RENDER_DIR=/tmp/kyron-backpack-qa-01 blender -b -t 2 --python-exit-code 1 -P scripts/media/rocketbox/qa_backpack_collision.py
KYRON_RENDER_DIR=/tmp/kyron-wall-qa-01 blender -b -t 2 --python-exit-code 1 -P scripts/media/rocketbox/qa_wall_contact.py
```

- Remada: corpo e bolsa sem interseção de malhas nos 96 quadros, bolso/bolsa acima do piso, quadril/ombros/pés fixos, cotovelos deslizam para trás, duas alças firmes. Não balançar o tronco ou deixar bolsa atravessar a pele.
- Parede: ambas as palmas apoiadas, sem atravessar a superfície, pés e punhos fixos. Amplitude curta, pescoço neutro.
- Cross-crunch: ambos os lados contralaterais, um pé firme, mãos leves próximas à cabeça sem puxar pescoço. Na variante gentil, joelhos alternam com rotação menor, sem forçar o contato.
- Inclinação alternada: ambos os lados, transferência visível só ao trocar de passada; pés ficam estáveis durante a inclinação, quadril recua e retorna. Variante curta é bilateral, pés fixos, mãos na cintura.
- Confirme corpo completo, leitura do gesto e loop contínuo sem corte em cada clipe. Quadro final e inicial devem se conectar naturalmente; não simule movimento com crossfade de imagens. Identifique expressamente "Posições de referência" se a alternativa for estática.
- Conferir técnica contra texto exato da ficha, não usar um movimento parecido com variante diferente, não inferir validação clínica a partir de medidas de rig.
- As fichas de produção têm os manifests individuais `manifest-*-rocketbox-v1.json` em `public/funcional15-media`, e `manifest-backpack-rocketbox-v1.json` em `public/hybrid15-media`. Eles guardam fonte/licença, medições, formatos, hashes e fallback dos ativos aprovados. Os novos PNGs/medidas são material de QA local e não precisam entrar no repositório.

## Publicar somente após aprovação

1. Compare MP4, poster e contato com versão atual. Atualize manifest com hashes/medidas da revisão aprovada; mantenha mídia anterior e fallback. Não altere horários, cronômetro, ficha, histórico ou narração por causa do vídeo.
2. Associe somente ao ID exato; alternativa adaptada pode ter amplitude diferente e merece material próprio. Exiba a atribuição MIT e "Animação 3D original".
3. Execute lint, testes, compilação, CI; abra na prévia, confirme MIME e SHA de todos os ativos. Só depois faça merge e confirme o endereço oficial.
4. Valide pela entrada real da ficha, preparação, reprodução, alternância vídeo/imagem, pausa e encerramento sem salvar. Teste como convidado para não criar histórico de treino. Para o Híbrido, verifique também os quatro arquivos narrados e o alinhamento do relógio.
5. Nova mídia só substitui uma demonstração se a execução for equivalente e de qualidade melhor. Não usar geração paga ou APIs que possam cobrar sem autorização; preserve versões e prefira uma referência honesta a uma animação incorreta.

A automação é uma ajuda de produção e QA visual; não substitui avaliação profissional de segurança ou prescrição individual.

## Evidência de reprodução (30/12/2026)

- Os seis scripts abriram o modelo/texturas e geraram um quadro de smoke em Blender 4.3.2.
- A partir dos PNGs completos aprovados, o encoder reproduziu os seis loops e seis posters (12 arquivos byte a byte, mesmo hardware/FFmpeg utilizado na publicação). Os hashes oficiais constam nos manifestos.
- As quatro durações do Híbrido reproduziram os hashes dos fluxos de áudio AAC e vídeo H.264 oficiais, o início em 0,276780 s e todas as durações de áudio/vídeo/contêiner (metadados de empacotamento MP4 podem diferir).
- Os QA geométricos completos passaram para a remada e a flexão na parede; nesta última a amplitude foi ajustada para 7,48 cm de descida da cabeça e flexão máxima de 47,82°, preservando contato de ambas as palmas e apoio dos pés.


## Saltos laterais — variante original 3D (30/12/2026)

`lateral_jump.py` produz dois saltos bilaterais curtos em 60 quadros a 24 fps (2,5 s). O modelo segue MIT como nas demonstrações anteriores. Pés separados, ambos apoiados nas fases de preparação e recepção; deslocamento lateral só no ar, joelhos flexionam no pouso. O script calcula altura mínima da malha a cada quadro e registra em `measurements.json`. Não é a variante unilateral skater hop.

```bash
export KYRON_RENDER_DIR=/tmp/kyron-lateral-render
export KYRON_RENDER_RESOLUTION=75 KYRON_RENDER_SAMPLES=32
blender -b -t 4 --python-exit-code 1 -P scripts/media/rocketbox/lateral_jump.py
ffmpeg -framerate 24 -i "$KYRON_RENDER_DIR/frame%03d.png" \
  -vf 'hqdn3d=1.3:1.3:2:2,eq=contrast=1.16:saturation=1.18:brightness=-0.025:gamma=0.95,drawbox=x=358:y=549:w=4:h=49:color=0x3575b2@0.60:t=fill,format=yuv420p' -an -c:v libx264 -preset slow -crf 20 -movflags +faststart lateral-jumps-v6.mp4
ffmpeg -ss 0.58 -i lateral-jumps-v6.mp4 -frames:v 1 -c:v libwebp -quality 88 lateral-jumps-v6.webp
```

A publicação usa `public/hiit15-real/manifest-v6-priority.json`; mantenha o v5 e os vídeos reais anteriores. Revise o ciclo, enquadramento e aterrissagem antes de reconstruir. As medidas geométricas não certificam aptidão clínica.
