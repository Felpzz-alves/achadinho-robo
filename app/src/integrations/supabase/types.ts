// Gerado por: npx supabase gen types typescript --local

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"aprendizados": {
                  Row: {
                    "alteracao": string,"aprendizado": string,"campanha": string,"created_at": string,"criativo": string,"data": string,"hipotese": string,"id": string,"proxima": string,"resultado": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alteracao"?: string,"aprendizado"?: string,"campanha"?: string,"created_at"?: string,"criativo"?: string,"data"?: string,"hipotese"?: string,"id"?: string,"proxima"?: string,"resultado"?: string,"status"?: string,"user_id"?: string
                  }
                  Update: {
                    "alteracao"?: string,"aprendizado"?: string,"campanha"?: string,"created_at"?: string,"criativo"?: string,"data"?: string,"hipotese"?: string,"id"?: string,"proxima"?: string,"resultado"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audio_library": {
                  Row: {
                    "approved": boolean,"audio_path": string,"category": string,"created_at": string,"duration": number,"id": string,"product_id": string | null,"texto": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved"?: boolean,"audio_path"?: string,"category"?: string,"created_at"?: string,"duration"?: number,"id"?: string,"product_id"?: string | null,"texto"?: string,"title"?: string,"user_id": string
                  }
                  Update: {
                    "approved"?: boolean,"audio_path"?: string,"category"?: string,"created_at"?: string,"duration"?: number,"id"?: string,"product_id"?: string | null,"texto"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audio_library_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_payments": {
                  Row: {
                    "amount": number,"created_at": string,"payment_id": string,"period_end": string | null,"request_id": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"payment_id": string,"period_end"?: string | null,"request_id": string,"status": string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"payment_id"?: string,"period_end"?: string | null,"request_id"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_payments_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "billing_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_payments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_requests": {
                  Row: {
                    "amount": number,"attempt": number,"created_at": string,"expires_at": string | null,"id": string,"init_point": string,"method": string,"months": number,"mp_id": string | null,"payer_email": string,"period": string,"plan": string,"provider_updated_at": string | null,"qr_base64": string,"qr_code": string,"status": string,"trial_end": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"attempt"?: number,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"init_point"?: string,"method": string,"months": number,"mp_id"?: string | null,"payer_email": string,"period": string,"plan": string,"provider_updated_at"?: string | null,"qr_base64"?: string,"qr_code"?: string,"status"?: string,"trial_end"?: string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"attempt"?: number,"created_at"?: string,"expires_at"?: string | null,"id"?: string,"init_point"?: string,"method"?: string,"months"?: number,"mp_id"?: string | null,"payer_email"?: string,"period"?: string,"plan"?: string,"provider_updated_at"?: string | null,"qr_base64"?: string,"qr_code"?: string,"status"?: string,"trial_end"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"campanha_metricas": {
                  Row: {
                    "alcance": number,"campanha_id": string,"cliques": number,"cliques_link": number,"comissao": number,"csv_import_id": string | null,"data": string,"fonte": string,"frequencia": number,"gasto": number,"id": string,"impressoes": number,"pedidos": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alcance"?: number,"campanha_id": string,"cliques"?: number,"cliques_link"?: number,"comissao"?: number,"csv_import_id"?: string | null,"data": string,"fonte"?: string,"frequencia"?: number,"gasto"?: number,"id"?: string,"impressoes"?: number,"pedidos"?: number,"user_id"?: string
                  }
                  Update: {
                    "alcance"?: number,"campanha_id"?: string,"cliques"?: number,"cliques_link"?: number,"comissao"?: number,"csv_import_id"?: string | null,"data"?: string,"fonte"?: string,"frequencia"?: number,"gasto"?: number,"id"?: string,"impressoes"?: number,"pedidos"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campanha_metricas_campanha_id_fkey"
      columns: ["campanha_id"]
isOneToOne: false
      referencedRelation: "campanhas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "metric_csv_owner"
      columns: ["csv_import_id","user_id"]
isOneToOne: false
      referencedRelation: "csv_imports"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"campanhas": {
                  Row: {
                    "acao": string,"anuncio_id": string,"ativada_em": string,"campanha_id": string,"conjunto_id": string,"created_at": string,"cta": string,"dia_teste": number,"error_message": string,"genero": string,"id": string,"idade_max": number,"idade_min": number,"inicio": string,"link": string,"link_url": string,"nome": string,"objetivo": string,"orcamento": number,"orcamento_diario": number,"otimizacao": string,"plataformas": string,"platform_adset_id": string,"platform_campaign_id": string,"produto": string,"produto_id": string,"publico": string,"recomendacao": string,"status": string,"sub_id": string,"sub_id_origem": string,"texto": string,"titulo": string,"user_id": string,"zernio_ad_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acao"?: string,"anuncio_id"?: string,"ativada_em"?: string,"campanha_id"?: string,"conjunto_id"?: string,"created_at"?: string,"cta"?: string,"dia_teste"?: number,"error_message"?: string,"genero"?: string,"id"?: string,"idade_max"?: number,"idade_min"?: number,"inicio"?: string,"link"?: string,"link_url"?: string,"nome"?: string,"objetivo"?: string,"orcamento"?: number,"orcamento_diario"?: number,"otimizacao"?: string,"plataformas"?: string,"platform_adset_id"?: string,"platform_campaign_id"?: string,"produto"?: string,"produto_id"?: string,"publico"?: string,"recomendacao"?: string,"status"?: string,"sub_id"?: string,"sub_id_origem"?: string,"texto"?: string,"titulo"?: string,"user_id"?: string,"zernio_ad_id"?: string
                  }
                  Update: {
                    "acao"?: string,"anuncio_id"?: string,"ativada_em"?: string,"campanha_id"?: string,"conjunto_id"?: string,"created_at"?: string,"cta"?: string,"dia_teste"?: number,"error_message"?: string,"genero"?: string,"id"?: string,"idade_max"?: number,"idade_min"?: number,"inicio"?: string,"link"?: string,"link_url"?: string,"nome"?: string,"objetivo"?: string,"orcamento"?: number,"orcamento_diario"?: number,"otimizacao"?: string,"plataformas"?: string,"platform_adset_id"?: string,"platform_campaign_id"?: string,"produto"?: string,"produto_id"?: string,"publico"?: string,"recomendacao"?: string,"status"?: string,"sub_id"?: string,"sub_id_origem"?: string,"texto"?: string,"titulo"?: string,"user_id"?: string,"zernio_ad_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"configuracoes": {
                  Row: {
                    "automatic_posting": boolean,"campaign_form": NonNullable<Json>,"genero": string,"horarios": (string)[],"idade": string,"legenda_opcoes": NonNullable<Json>,"legenda_template": string | null,"orcamento": number,"template_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "automatic_posting"?: boolean,"campaign_form"?: NonNullable<Json>,"genero"?: string,"horarios"?: (string)[],"idade"?: string,"legenda_opcoes"?: NonNullable<Json>,"legenda_template"?: string | null,"orcamento"?: number,"template_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "automatic_posting"?: boolean,"campaign_form"?: NonNullable<Json>,"genero"?: string,"horarios"?: (string)[],"idade"?: string,"legenda_opcoes"?: NonNullable<Json>,"legenda_template"?: string | null,"orcamento"?: number,"template_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"csv_imports": {
                  Row: {
                    "created_at": string,"fingerprint": string,"id": string,"linhas": number,"nome": string,"periodo_fim": string,"periodo_inicio": string,"tipo": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fingerprint": string,"id"?: string,"linhas"?: number,"nome": string,"periodo_fim": string,"periodo_inicio": string,"tipo": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"fingerprint"?: string,"id"?: string,"linhas"?: number,"nome"?: string,"periodo_fim"?: string,"periodo_inicio"?: string,"tipo"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"custom_templates": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"specification": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name"?: string,"specification"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"specification"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"edit_jobs": {
                  Row: {
                    "created_at": string,"destination": string,"error_message": string,"id": string,"product_id": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"destination"?: string,"error_message"?: string,"id"?: string,"product_id": string,"status"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"destination"?: string,"error_message"?: string,"id"?: string,"product_id"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "edit_jobs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "produtos"
      referencedColumns: ["id"]
    }
                  ]
                },"gasto_manual": {
                  Row: {
                    "data": string,"id": string,"sub_id": string,"user_id": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "data": string,"id"?: string,"sub_id"?: string,"user_id"?: string,"valor"?: number
                  }
                  Update: {
                    "data"?: string,"id"?: string,"sub_id"?: string,"user_id"?: string,"valor"?: number
                  }
                  Relationships: [
                    
                  ]
                },"gastos": {
                  Row: {
                    "cliques": number | null,"created_at": string,"data": string,"id": string,"sub_id": string,"user_id": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cliques"?: number | null,"created_at"?: string,"data": string,"id"?: string,"sub_id": string,"user_id"?: string,"valor"?: number
                  }
                  Update: {
                    "cliques"?: number | null,"created_at"?: string,"data"?: string,"id"?: string,"sub_id"?: string,"user_id"?: string,"valor"?: number
                  }
                  Relationships: [
                    
                  ]
                },"kiwify_access": {
                  Row: {
                    "current_period_end": string | null,"email": string,"event_at": string,"order_id": string,"plan": string,"status": string,"subscription_id": string,"trial_ends_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_period_end"?: string | null,"email": string,"event_at"?: string,"order_id"?: string,"plan": string,"status": string,"subscription_id"?: string,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "current_period_end"?: string | null,"email"?: string,"event_at"?: string,"order_id"?: string,"plan"?: string,"status"?: string,"subscription_id"?: string,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"kiwify_events": {
                  Row: {
                    "created_at": string,"dedupe_key": string,"email": string,"event": string,"order_id": string,"plan": string,"result": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key": string,"email"?: string,"event"?: string,"order_id"?: string,"plan"?: string,"result"?: string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string,"email"?: string,"event"?: string,"order_id"?: string,"plan"?: string,"result"?: string
                  }
                  Relationships: [
                    
                  ]
                },"postagens": {
                  Row: {
                    "created_at": string,"horario": string,"id": string,"produto": string,"produto_id": string,"reel_link": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"horario"?: string,"id"?: string,"produto"?: string,"produto_id"?: string,"reel_link"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"horario"?: string,"id"?: string,"produto"?: string,"produto_id"?: string,"reel_link"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"produtos": {
                  Row: {
                    "ad_text": string,"aprovado_em": string | null,"audio_path": string,"automatic_campaign": boolean,"beneficios": string,"categoria": string,"created_at": string,"data": string,"error_message": string,"etapa": string,"falar_preco": boolean,"final_path": string,"hashtags": string,"hashtags_list": (string)[],"hook_text": string,"id": string,"legenda": string,"legenda_opcoes": NonNullable<Json>,"legenda_video": boolean,"link": string,"link_afiliado": string,"modo_postagem": string,"nome": string,"nome_provisorio": string,"ordem": number | null,"palavra": string,"pipeline": string,"postar_em": string,"preco": number,"preco_atualizado_em": string | null,"preview_path": string,"raw_path": string,"reel_link": string,"roteiro": string,"scheduled_for": string,"sub_id": string,"subcategoria": string,"template_id": string,"user_id": string,"voice_id": string,"voice_mode": string,"zernio_post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ad_text"?: string,"aprovado_em"?: string | null,"audio_path"?: string,"automatic_campaign"?: boolean,"beneficios"?: string,"categoria"?: string,"created_at"?: string,"data"?: string,"error_message"?: string,"etapa"?: string,"falar_preco"?: boolean,"final_path"?: string,"hashtags"?: string,"hashtags_list"?: (string)[],"hook_text"?: string,"id"?: string,"legenda"?: string,"legenda_opcoes"?: NonNullable<Json>,"legenda_video"?: boolean,"link"?: string,"link_afiliado"?: string,"modo_postagem"?: string,"nome"?: string,"nome_provisorio"?: string,"ordem"?: number | null,"palavra"?: string,"pipeline"?: string,"postar_em"?: string,"preco"?: number,"preco_atualizado_em"?: string | null,"preview_path"?: string,"raw_path"?: string,"reel_link"?: string,"roteiro"?: string,"scheduled_for"?: string,"sub_id"?: string,"subcategoria"?: string,"template_id"?: string,"user_id"?: string,"voice_id"?: string,"voice_mode"?: string,"zernio_post_id"?: string
                  }
                  Update: {
                    "ad_text"?: string,"aprovado_em"?: string | null,"audio_path"?: string,"automatic_campaign"?: boolean,"beneficios"?: string,"categoria"?: string,"created_at"?: string,"data"?: string,"error_message"?: string,"etapa"?: string,"falar_preco"?: boolean,"final_path"?: string,"hashtags"?: string,"hashtags_list"?: (string)[],"hook_text"?: string,"id"?: string,"legenda"?: string,"legenda_opcoes"?: NonNullable<Json>,"legenda_video"?: boolean,"link"?: string,"link_afiliado"?: string,"modo_postagem"?: string,"nome"?: string,"nome_provisorio"?: string,"ordem"?: number | null,"palavra"?: string,"pipeline"?: string,"postar_em"?: string,"preco"?: number,"preco_atualizado_em"?: string | null,"preview_path"?: string,"raw_path"?: string,"reel_link"?: string,"roteiro"?: string,"scheduled_for"?: string,"sub_id"?: string,"subcategoria"?: string,"template_id"?: string,"user_id"?: string,"voice_id"?: string,"voice_mode"?: string,"zernio_post_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "audio_consent": boolean,"codigo_indicacao": string,"colunas_campanha": NonNullable<Json>,"created_at": string,"id": string,"imposto_nf_pct": number,"indicado_por": string | null,"loja": string,"meta_ad_account_id": string,"nome": string,"zernio_account_id": string,"zernio_ads_account_id": string,"zernio_profile_id": string,"zernio_username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_consent"?: boolean,"codigo_indicacao"?: string,"colunas_campanha"?: NonNullable<Json>,"created_at"?: string,"id": string,"imposto_nf_pct"?: number,"indicado_por"?: string | null,"loja"?: string,"meta_ad_account_id"?: string,"nome"?: string,"zernio_account_id"?: string,"zernio_ads_account_id"?: string,"zernio_profile_id"?: string,"zernio_username"?: string
                  }
                  Update: {
                    "audio_consent"?: boolean,"codigo_indicacao"?: string,"colunas_campanha"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"imposto_nf_pct"?: number,"indicado_por"?: string | null,"loja"?: string,"meta_ad_account_id"?: string,"nome"?: string,"zernio_account_id"?: string,"zernio_ads_account_id"?: string,"zernio_profile_id"?: string,"zernio_username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_referrer_fk"
      columns: ["indicado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"referencias": {
                  Row: {
                    "anunciante": string,"created_at": string,"cta": string,"dias": number,"formato": string,"gancho": string,"id": string,"inicio": string,"observacao": string,"oferta": string,"produto": string,"texto": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anunciante"?: string,"created_at"?: string,"cta"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"inicio"?: string,"observacao"?: string,"oferta"?: string,"produto"?: string,"texto"?: string,"user_id"?: string
                  }
                  Update: {
                    "anunciante"?: string,"created_at"?: string,"cta"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"inicio"?: string,"observacao"?: string,"oferta"?: string,"produto"?: string,"texto"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"running_ads": {
                  Row: {
                    "anunciante": string,"dias": number,"formato": string,"gancho": string,"id": string,"library_link": string,"produto": string,"shopee_link": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anunciante"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"library_link"?: string,"produto"?: string,"shopee_link"?: string,"updated_at"?: string
                  }
                  Update: {
                    "anunciante"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"library_link"?: string,"produto"?: string,"shopee_link"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shopee_cliques": {
                  Row: {
                    "canal": string,"click_id": string,"csv_import_id": string | null,"horario": string,"id": string,"sub_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canal"?: string,"click_id": string,"csv_import_id"?: string | null,"horario": string,"id"?: string,"sub_id"?: string,"user_id"?: string
                  }
                  Update: {
                    "canal"?: string,"click_id"?: string,"csv_import_id"?: string | null,"horario"?: string,"id"?: string,"sub_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clicks_csv_owner"
      columns: ["csv_import_id","user_id"]
isOneToOne: false
      referencedRelation: "csv_imports"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"shopee_credentials": {
                  Row: {
                    "ciphertext": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ciphertext": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ciphertext"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shopee_vendas": {
                  Row: {
                    "canal": string,"categoria": string,"comissao_liquida": number,"csv_import_id": string | null,"horario_clique": string | null,"horario_pedido": string,"id": string,"item_id": string,"loja": string,"order_id": string,"preco": number,"produto": string,"quantidade": number,"status": string,"sub_id": string,"tipo": string,"user_id": string,"valor_compra": number
                  }
                  ComputedFields: never
                  Insert: {
                    "canal"?: string,"categoria"?: string,"comissao_liquida"?: number,"csv_import_id"?: string | null,"horario_clique"?: string | null,"horario_pedido": string,"id"?: string,"item_id": string,"loja"?: string,"order_id": string,"preco"?: number,"produto"?: string,"quantidade"?: number,"status": string,"sub_id"?: string,"tipo"?: string,"user_id"?: string,"valor_compra"?: number
                  }
                  Update: {
                    "canal"?: string,"categoria"?: string,"comissao_liquida"?: number,"csv_import_id"?: string | null,"horario_clique"?: string | null,"horario_pedido"?: string,"id"?: string,"item_id"?: string,"loja"?: string,"order_id"?: string,"preco"?: number,"produto"?: string,"quantidade"?: number,"status"?: string,"sub_id"?: string,"tipo"?: string,"user_id"?: string,"valor_compra"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_csv_owner"
      columns: ["csv_import_id","user_id"]
isOneToOne: false
      referencedRelation: "csv_imports"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"style_requests": {
                  Row: {
                    "analysis": string,"created_at": string,"description": string,"example_path": string,"id": string,"product_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis"?: string,"created_at"?: string,"description"?: string,"example_path"?: string,"id"?: string,"product_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Update: {
                    "analysis"?: string,"created_at"?: string,"description"?: string,"example_path"?: string,"id"?: string,"product_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_request_id": string | null,"billing_source": string,"current_period_end": string | null,"kiwify_email": string,"kiwify_subscription_id": string,"mp_payer_email": string,"mp_preapproval_id": string | null,"plan": string,"sem_limite": boolean,"status": string,"trial_ends_at": string,"usage_month": string,"usage_week": string,"user_id": string,"videos_used_this_month": number,"videos_used_this_week": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_request_id"?: string | null,"billing_source"?: string,"current_period_end"?: string | null,"kiwify_email"?: string,"kiwify_subscription_id"?: string,"mp_payer_email"?: string,"mp_preapproval_id"?: string | null,"plan"?: string,"sem_limite"?: boolean,"status"?: string,"trial_ends_at"?: string,"usage_month"?: string,"usage_week"?: string,"user_id"?: string,"videos_used_this_month"?: number,"videos_used_this_week"?: number
                  }
                  Update: {
                    "billing_request_id"?: string | null,"billing_source"?: string,"current_period_end"?: string | null,"kiwify_email"?: string,"kiwify_subscription_id"?: string,"mp_payer_email"?: string,"mp_preapproval_id"?: string | null,"plan"?: string,"sem_limite"?: boolean,"status"?: string,"trial_ends_at"?: string,"usage_month"?: string,"usage_week"?: string,"user_id"?: string,"videos_used_this_month"?: number,"videos_used_this_week"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_billing_request_id_fkey"
      columns: ["billing_request_id"]
isOneToOne: false
      referencedRelation: "billing_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"textos_anuncio": {
                  Row: {
                    "created_at": string,"id": string,"texto": string,"titulo": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"texto"?: string,"titulo"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"texto"?: string,"titulo"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trending_videos": {
                  Row: {
                    "anunciante": string,"dias": number,"formato": string,"gancho": string,"id": string,"library_link": string,"produto": string,"shopee_link": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anunciante"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"library_link"?: string,"produto"?: string,"shopee_link"?: string,"updated_at"?: string
                  }
                  Update: {
                    "anunciante"?: string,"dias"?: number,"formato"?: string,"gancho"?: string,"id"?: string,"library_link"?: string,"produto"?: string,"shopee_link"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_credentials": {
                  Row: {
                    "ciphertext": string,"last_four": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ciphertext": string,"last_four": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ciphertext"?: string,"last_four"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "id": string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "id"?: string,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vendas": {
                  Row: {
                    "comissao": number,"created_at": string,"data": string,"id": string,"sub_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comissao"?: number,"created_at"?: string,"data": string,"id"?: string,"sub_id": string,"user_id"?: string
                  }
                  Update: {
                    "comissao"?: number,"created_at"?: string,"data"?: string,"id"?: string,"sub_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"weekly_ranking": {
                  Row: {
                    "comissao_percent": number,"dias": number,"estoque": number,"id": string,"nota": number,"preco": number,"produto": string,"score": number,"shopee_link": string,"updated_at": string,"vendidos": number,"week_label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comissao_percent"?: number,"dias"?: number,"estoque"?: number,"id"?: string,"nota"?: number,"preco"?: number,"produto"?: string,"score"?: number,"shopee_link"?: string,"updated_at"?: string,"vendidos"?: number,"week_label"?: string
                  }
                  Update: {
                    "comissao_percent"?: number,"dias"?: number,"estoque"?: number,"id"?: string,"nota"?: number,"preco"?: number,"produto"?: string,"score"?: number,"shopee_link"?: string,"updated_at"?: string,"vendidos"?: number,"week_label"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_billing_payment":
{ Args: { "_amount": number,"_payment": string,"_request": string,"_status": string }; Returns: boolean
                           },
"apply_billing_preapproval":
{ Args: { "_next": string,"_request": string,"_status": string,"_updated": string }; Returns: boolean
                           },
"apply_kiwify_access":
{ Args: { "_email": string,"_event_at": string,"_order_id": string,"_period_end": string,"_plan": string,"_status": string,"_subscription_id": string,"_trial_ends_at": string }; Returns: string
                           },
"apply_product_identification":
{ Args: { "_categoria": string,"_hashtags": (string)[],"_id": string,"_nome": string,"_subcategoria": string }; Returns: Json
                           },
"campaign_csv_name":
{ Args: { "_name": string }; Returns: string
                           },
"eligible_shopee_sale_status":
{ Args: { "_status": string }; Returns: boolean
                           },
"ensure_product_sub_id":
{ Args: { "_product_id": string }; Returns: string
                           },
"finish_raw_video_deletion":
{ Args: { "_ids": (string)[],"_owner": string }; Returns: number
                           },
"has_active_access":
{ Args: { "_user": string }; Returns: boolean
                           },
"has_audio_library_access":
{ Args: { "_user": string }; Returns: boolean
                           },
"has_role":
{ Args: { "_role": Database["public"]['Enums']["app_role"],"_user_id": string }; Returns: boolean
                           },
"import_campaign_csv":
{ Args: { "_fim": string,"_fingerprint": string,"_inicio": string,"_nome": string,"_rows": Json,"_tipo": string }; Returns: Json
                           },
"referral_dashboard":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"refresh_campaign_csv_metrics":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"remove_campaign_csv_file":
{ Args: { "_id": string }; Returns: boolean
                           },
"reserve_billing_request":
{ Args: { "_amount": number,"_email": string,"_method": string,"_months": number,"_period": string,"_plan": string,"_user": string }; Returns: {
              "amount": number,
"attempt": number,
"created_at": string,
"expires_at": string | null,
"id": string,
"init_point": string,
"method": string,
"months": number,
"mp_id": string | null,
"payer_email": string,
"period": string,
"plan": string,
"provider_updated_at": string | null,
"qr_base64": string,
"qr_code": string,
"status": string,
"trial_end": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "billing_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"reserve_raw_video_deletion":
{ Args: { "_ids": (string)[],"_owner": string }; Returns: Json
                           },
"sync_kiwify_subscription":
{ Args: { "_email": string }; Returns: string
                           }
          }
          Enums: {
            "app_role": "admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["admin"]
          }
        }
} as const
