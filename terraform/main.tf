provider "aws" {
  region = "eu-west-3"
}

resource "aws_instance" "example" {
  ami           = "ami-05f928a08df2031a5"
  instance_type = "t3.micro"
  tags = {
    Name = "HelloWorld"
  }
}
