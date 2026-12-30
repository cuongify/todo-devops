variable "cloudflare_zone_id" {
  description = "Zone ID cua canadan.link (Cloudflare > Overview > API)"
}

resource "cloudflare_dns_record" "todo" {
  zone_id = var.cloudflare_zone_id
  name    = "todo"
  type    = "A"
  content = aws_eip.app.public_ip
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "grafana" {
  zone_id = var.cloudflare_zone_id
  name    = "grafana"
  type    = "A"
  content = aws_eip.app.public_ip
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "jenkins" {
  zone_id = var.cloudflare_zone_id
  name    = "jenkins"
  type    = "A"
  content = aws_eip.jenkins.public_ip
  proxied = true
  ttl     = 1
}

output "app_url" {
  value = "https://todo.canadan.link"
}
output "app_grafana_url" {
  value = "https://grafana.canadan.link"
}
output "jenkins_https_url" {
  value = "https://jenkins.canadan.link"
}