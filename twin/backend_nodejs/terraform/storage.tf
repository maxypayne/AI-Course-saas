# TODO T1 — deux buckets privés : aws_s3_bucket.memory et .frontend.
# Pour chacun : aws_s3_bucket_public_access_block, les 4 options à true.
# Ajouter aws_s3_bucket_server_side_encryption_configuration (AES256).
# force_destroy = false : ne pas effacer silencieusement les conversations.
# Ajouter expiration de conversations/ après 30 jours (aws_s3_bucket_lifecycle_configuration).
# Voir docs/terraform-pas-a-pas.md, étape T1, avant de remplacer ces commentaires.
