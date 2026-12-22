# Insère l'appel de la règle dans layout/theme.liquid, juste avant <title>. Refuse si le fichier n'est pas comme prévu.
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
APPEL='''    {%- comment -%} Fiches produit : titre et description Google écrits à partir de la fiche (snippets/fm-seo-produit.liquid) {%- endcomment -%}
    {%- if request.page_type == 'product' -%}
      {%- capture fm_seo_titre -%}{% render 'fm-seo-produit', product: product, champ: 'titre', actuel: page_title, marque: shop.name %}{%- endcapture -%}
      {%- capture fm_seo_description -%}{% render 'fm-seo-produit', product: product, champ: 'description', actuel: page_description %}{%- endcapture -%}
      {%- assign fm_document_title = fm_seo_titre | strip -%}
      {%- assign fm_meta_description = fm_seo_description | strip_html | replace: '&#39;', "'" | replace: '&quot;', '"' | replace: '&amp;', '&' | strip | truncate: 160 -%}
    {%- endif -%}
'''
if 'fm-seo-produit' in s: sys.exit('déjà installé')
repere='    <title>{{ fm_document_title }}'
if s.count(repere)!=1 or s.count('assign fm_meta_description')<1 or s.count('<meta name="description" content="{{ fm_meta_description')!=1: sys.exit(f'repère inattendu : title {s.count(repere)}, meta {s.count("fm_meta_description")}')
open(p,'w',encoding='utf-8').write(s.replace(repere,APPEL+repere)); print('ok')
