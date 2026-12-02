output "public_ip" {
  value       = aws_instance.taskflow.public_ip
  description = "Open http://<public_ip> after deploying TaskFlow"
}
output "ssh_command" {
  value       = "ssh -i <your-key.pem> ubuntu@${aws_instance.taskflow.public_ip}"
  description = "SSH command template"
}
