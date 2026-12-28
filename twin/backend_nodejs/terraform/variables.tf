variable "aws_region" {
  description = "Région du backend et des buckets ; CloudFront est global."
  type        = string
  default     = "eu-west-3"
}

variable "project_name" {
  description = "Préfixe utilisé pour nommer les ressources de cet atelier."
  type        = string
  default     = "twin-nodejs"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,24}$", var.project_name))
    error_message = "Utiliser 3 à 25 caractères : minuscules, chiffres, tirets."
  }
}

variable "environment" {
  type    = string
  default = "dev"
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Choisir dev, staging ou prod."
  }
}

variable "bucket_suffix" {
  description = "Suffixe personnel pour obtenir des noms de buckets uniques mondialement."
  type        = string
  default     = "a-remplacer"
  validation {
    condition     = can(regex("^[a-z0-9-]{3,16}$", var.bucket_suffix))
    error_message = "Utiliser 3 à 16 caractères : minuscules, chiffres, tirets."
  }
}

variable "local_frontend_origin" {
  description = "Origine exacte du frontend local, sans slash final."
  type        = string
  default     = "http://localhost:3000"
}

variable "openai_model" {
  type    = string
  default = "gpt-4o-mini"
}
