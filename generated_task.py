def sum_three_numbers(num1, num2, num3):
  """
  This function takes three numbers as input and returns their sum.
  """
  return num1 + num2 + num3

# Get input from the user
num1 = float(input("Enter the first number: "))
num2 = float(input("Enter the second number: "))
num3 = float(input("Enter the third number: "))

# Calculate the sum
sum = sum_three_numbers(num1, num2, num3)

# Print the sum
print("The sum of the three numbers is:", sum)
