variable "aws_region" {
  description = "AWS region for the TaskFlow server"
  type        = string
  default     = "ap-southeast-2"
}
variable "instance_type" {
  description = "4 GiB baseline for Jenkins plus the application and monitoring stack; check current AWS pricing"
  type        = string
  default     = "t3.medium"
}
variable "admin_cidr" {
  description = "Your public IPv4 CIDR for SSH, e.g. 203.0.113.10/32. Do not use 0.0.0.0/0."
  type        = string
}
variable "key_name" {
  description = "Existing EC2 key pair name in the selected region"
  type        = string
}
