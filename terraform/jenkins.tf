# Intance type
variable "jenkins_instance_type" {
  default = "c7i-flex.large" # 2core, 4G Ram in free tiew plan
}

resource "aws_security_group" "jenkins" {
  name        = "${var.project}-jenkins-sg"
  description = "SSH +jenkins UI/webhook"

  # Inbound settings
  dynamic "ingress" {
    for_each = [22, 8080] # For port 22 and 8080
    content {
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }

  ingress {
    description = "HTTPS tu Cloudflare"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Outbound settings
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_instance" "jenkins" {
  ami                    = data.aws_ami.ubuntu.id # amazon machine image ID
  instance_type          = var.jenkins_instance_type
  key_name               = aws_key_pair.deployer.key_name  # SSH key, same app key 
  vpc_security_group_ids = [aws_security_group.jenkins.id] # Attach sg to intance
  root_block_device {
    volume_size = 20    # 20GB
    volume_type = "gp3" # SSD gp3
  }

  lifecycle {
    ignore_changes = [ami]
  }

  # Display on AWS console
  tags = {
    Name = "${var.project}-jenkins"
  }
}

# Elastic IP - Ip tinh
resource "aws_eip" "jenkins" {
  instance = aws_instance.jenkins.id # Attach EIP to public ip of VM instance
  domain   = "vpc"                   # Phạm vi của EIP: VPC (Virtual Private Cloud).
}

# Export public ip
output "jenkins_ip" {
  value = aws_eip.jenkins.public_ip
}
output "jenkins_url" {
  value = "http://${aws_eip.jenkins.public_ip}:8080"
}
