terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.region
}

# Tìm image Ubuntu 22.04 mới nhất do Canonical phát hành
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }
}

# Đưa public key lên để ssh vào máy 
resource "aws_key_pair" "deployer" {
  key_name   = "${var.project}-key"
  public_key = file(pathexpand(var.public_key_path))
}

# Tường lửa : chỉ mở những cổng cần dùng
resource "aws_security_group" "web" {
  name        = "${var.project}-sg"
  description = "SSH, HTTP, HTTPS, Grafana, Prometheus"

  dynamic "ingress" {
    for_each = [22, 80, 443]
    content {
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# May chu VPS
resource "aws_instance" "app" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.deployer.key_name
  vpc_security_group_ids = [aws_security_group.web.id]

  lifecycle {
    ignore_changes = [ami]
  }

  # O dia
  root_block_device {
    volume_size = 10
    volume_type = "gp3"
  }

  tags = {
    Name = var.project
  }
}

# Ip tinh khong bi thay doi khi tat may
resource "aws_eip" "app" {
  instance = aws_instance.app.id
  domain   = "vpc"
}



